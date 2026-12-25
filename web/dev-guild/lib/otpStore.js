import { mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import pg from "pg";
import { pgPoolOptions } from "./pgOptions.js";
import { usesPostgres } from "./store.js";

// One-time-code state shared by every isolate. Vercel does not share /tmp, so
// production (GUILD_STORE=postgres) keeps the active nonce, attempt count, and
// consumed flag in Postgres. Local and demo hosts use a file beside the
// session revocation file. Demo mode stays off Postgres on purpose: a host
// that sets both GUILD_DEMO=1 and DATABASE_URL must not write challenge rows
// into the shared production database.

const memory = globalThis.__guildOtpStore || (globalThis.__guildOtpStore = new Map());
const fileChains = globalThis.__guildOtpFileChains || (globalThis.__guildOtpFileChains = new Map());

function filePath(env) {
  const source = env || process.env;
  const session = String(source.GUILD_SESSION_FILE || "/tmp/dev-guild-sessions.json").trim();
  return `${session}.otp.json`;
}

function readFileState(env) {
  try {
    const parsed = JSON.parse(readFileSync(filePath(env), "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeFileState(state, env) {
  const file = filePath(env);
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(state), { mode: 0o600 });
  renameSync(tmp, file);
}

function prune(state, now) {
  for (const [key, row] of Object.entries(state)) {
    if (!row || Number(row.expiresAt) <= now) delete state[key];
  }
  return state;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withFileLock(env, fn) {
  const file = filePath(env);
  const previous = fileChains.get(file) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  fileChains.set(file, previous.then(() => current, () => current));
  await previous.catch(() => {});
  const lock = `${file}.lock`;
  const started = Date.now();
  try {
    mkdirSync(dirname(file), { recursive: true });
    for (;;) {
      try {
        mkdirSync(lock);
        break;
      } catch (err) {
        if (!err || err.code !== "EEXIST") throw err;
        try {
          if (Date.now() - statSync(lock).mtimeMs > 5000) {
            rmSync(lock, { recursive: true, force: true });
            continue;
          }
        } catch {
          // The lock disappeared between the failed mkdir and the stat.
        }
        if (Date.now() - started > 4000) throw new Error("OTP store lock timed out");
        await sleep(10);
      }
    }
    try {
      return await fn();
    } finally {
      rmSync(lock, { recursive: true, force: true });
    }
  } finally {
    release();
    if (fileChains.get(file) === current) fileChains.delete(file);
  }
}

function poolFor(env) {
  const source = env || process.env;
  const connectionString = String(source.DATABASE_URL || process.env.DATABASE_URL || "").trim();
  if (!connectionString) throw new Error("GUILD_STORE=postgres requires DATABASE_URL");
  if (!globalThis.__guildOtpPool) {
    globalThis.__guildOtpPool = new pg.Pool(pgPoolOptions(connectionString, { max: 1 }, source));
  }
  return globalThis.__guildOtpPool;
}

async function ensureTable(pool) {
  if (globalThis.__guildOtpTableReady) return;
  await pool.query(`
    create table if not exists guild_otp_challenges (
      dest_key text primary key,
      nonce text not null,
      attempts integer not null default 0,
      expires_at bigint not null,
      consumed boolean not null default false
    )
  `);
  globalThis.__guildOtpTableReady = true;
}

async function pruneExpiredPostgres(pool, now = Date.now()) {
  await pool.query("delete from guild_otp_challenges where expires_at <= $1", [now]);
}

function rowFromFile(row) {
  return {
    nonce: row.nonce,
    attempts: Number(row.attempts) || 0,
    expiresAt: Number(row.expiresAt) || 0,
    consumed: Boolean(row.consumed),
  };
}

export function resetOtpStoreForTest() {
  memory.clear();
}

async function writeOtpRecord(destKey, row, env) {
  if (usesPostgres(env)) {
    const pool = poolFor(env);
    await ensureTable(pool);
    await pruneExpiredPostgres(pool);
    await pool.query(
      `insert into guild_otp_challenges (dest_key, nonce, attempts, expires_at, consumed)
       values ($1, $2, $3, $4, $5)
       on conflict (dest_key) do update
         set nonce = excluded.nonce, attempts = excluded.attempts, expires_at = excluded.expires_at, consumed = excluded.consumed`,
      [destKey, row.nonce, row.attempts, row.expiresAt, row.consumed],
    );
    return;
  }
  await withFileLock(env, () => {
    const state = prune(readFileState(env), Date.now());
    state[destKey] = row;
    writeFileState(state, env);
    memory.set(destKey, row);
  });
}

export async function replaceOtpChallenge(destKey, challenge, env) {
  await writeOtpRecord(destKey, {
    nonce: challenge.nonce,
    attempts: 0,
    expiresAt: challenge.expiresAt,
    consumed: false,
  }, env);
}

export async function restoreOtpRecord(destKey, record, env, expectedNonce) {
  if (!record || typeof record.nonce !== "string" || typeof expectedNonce !== "string") return false;
  const row = {
    nonce: record.nonce,
    attempts: Number(record.attempts) || 0,
    expiresAt: Number(record.expiresAt) || 0,
    consumed: Boolean(record.consumed),
  };
  if (usesPostgres(env)) {
    const pool = poolFor(env);
    await ensureTable(pool);
    await pruneExpiredPostgres(pool);
    const { rowCount } = await pool.query(
      `update guild_otp_challenges
          set nonce = $3, attempts = $4, expires_at = $5, consumed = $6
        where dest_key = $1 and nonce = $2`,
      [destKey, expectedNonce, row.nonce, row.attempts, row.expiresAt, row.consumed],
    );
    return rowCount === 1;
  }
  return withFileLock(env, () => {
    const state = prune(readFileState(env), Date.now());
    const current = state[destKey] ? rowFromFile(state[destKey]) : memory.get(destKey);
    if (!current || current.nonce !== expectedNonce) return false;
    state[destKey] = row;
    writeFileState(state, env);
    memory.set(destKey, row);
    return true;
  });
}

export async function readOtpRecord(destKey, env) {
  if (usesPostgres(env)) {
    const pool = poolFor(env);
    await ensureTable(pool);
    await pruneExpiredPostgres(pool);
    const { rows } = await pool.query(
      "select nonce, attempts, expires_at, consumed from guild_otp_challenges where dest_key = $1",
      [destKey],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      nonce: row.nonce,
      attempts: Number(row.attempts) || 0,
      expiresAt: Number(row.expires_at) || 0,
      consumed: Boolean(row.consumed),
    };
  }
  const state = readFileState(env);
  const row = state[destKey];
  if (row) {
    const copy = rowFromFile(row);
    memory.set(destKey, copy);
    return { ...copy };
  }
  const cached = memory.get(destKey);
  return cached ? { ...cached } : null;
}

export async function noteOtpAttempt(destKey, nonce, env, maxAttempts = 5) {
  const limit = Number(maxAttempts) > 0 ? Number(maxAttempts) : 5;
  if (usesPostgres(env)) {
    const pool = poolFor(env);
    await ensureTable(pool);
    await pruneExpiredPostgres(pool);
    const { rows } = await pool.query(
      `update guild_otp_challenges
          set attempts = attempts + 1
        where dest_key = $1 and nonce = $2 and consumed = false and attempts < $3
        returning attempts`,
      [destKey, nonce, limit],
    );
    if (rows[0]) return Number(rows[0].attempts);
    const current = await readOtpRecord(destKey, env);
    if (current && current.nonce === nonce && !current.consumed && current.attempts >= limit) {
      return limit + 1;
    }
    return null;
  }
  return withFileLock(env, () => {
    const state = prune(readFileState(env), Date.now());
    const current = state[destKey] ? rowFromFile(state[destKey]) : memory.get(destKey);
    if (!current || current.nonce !== nonce || current.consumed) return null;
    if (current.attempts >= limit) return limit + 1;
    current.attempts += 1;
    state[destKey] = current;
    writeFileState(state, env);
    memory.set(destKey, current);
    return current.attempts;
  });
}

export async function consumeOtpRecord(destKey, nonce, env) {
  if (usesPostgres(env)) {
    const pool = poolFor(env);
    await ensureTable(pool);
    await pruneExpiredPostgres(pool);
    const { rowCount } = await pool.query(
      `update guild_otp_challenges
          set consumed = true
        where dest_key = $1 and nonce = $2 and consumed = false`,
      [destKey, nonce],
    );
    return rowCount === 1;
  }
  return withFileLock(env, () => {
    const state = prune(readFileState(env), Date.now());
    const current = state[destKey] ? rowFromFile(state[destKey]) : memory.get(destKey);
    if (!current || current.nonce !== nonce || current.consumed) return false;
    current.consumed = true;
    state[destKey] = current;
    writeFileState(state, env);
    memory.set(destKey, current);
    return true;
  });
}
