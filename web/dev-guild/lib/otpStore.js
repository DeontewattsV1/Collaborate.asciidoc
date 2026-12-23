import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import pg from "pg";
import { pgPoolOptions } from "./pgOptions.js";
import { usesPostgres } from "./store.js";

// One-time-code state shared by every isolate. Vercel does not share /tmp, so
// production (GUILD_STORE=postgres) keeps the active nonce, attempt count, and
// consumed flag in Postgres. Local and demo hosts use a file beside the
// session revocation file.

const memory = globalThis.__guildOtpStore || (globalThis.__guildOtpStore = new Map());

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

export function resetOtpStoreForTest() {
  memory.clear();
}

export async function replaceOtpChallenge(destKey, challenge, env) {
  const row = {
    nonce: challenge.nonce,
    attempts: 0,
    expiresAt: challenge.expiresAt,
    consumed: false,
  };
  if (usesPostgres(env)) {
    const pool = poolFor(env);
    await ensureTable(pool);
    await pool.query(
      `insert into guild_otp_challenges (dest_key, nonce, attempts, expires_at, consumed)
       values ($1, $2, 0, $3, false)
       on conflict (dest_key) do update
         set nonce = excluded.nonce, attempts = 0, expires_at = excluded.expires_at, consumed = false`,
      [destKey, row.nonce, row.expiresAt],
    );
    return;
  }
  const state = prune(readFileState(env), Date.now());
  state[destKey] = row;
  writeFileState(state, env);
  memory.set(destKey, row);
}

export async function readOtpRecord(destKey, env) {
  if (usesPostgres(env)) {
    const pool = poolFor(env);
    await ensureTable(pool);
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
  const cached = memory.get(destKey);
  if (cached) return { ...cached };
  const state = readFileState(env);
  const row = state[destKey];
  if (!row) return null;
  memory.set(destKey, row);
  return { ...row };
}

export async function noteOtpAttempt(destKey, nonce, env) {
  if (usesPostgres(env)) {
    const pool = poolFor(env);
    await ensureTable(pool);
    const { rows } = await pool.query(
      `update guild_otp_challenges
          set attempts = attempts + 1
        where dest_key = $1 and nonce = $2 and consumed = false
        returning attempts`,
      [destKey, nonce],
    );
    return rows[0] ? Number(rows[0].attempts) : null;
  }
  const current = await readOtpRecord(destKey, env);
  if (!current || current.nonce !== nonce || current.consumed) return null;
  current.attempts += 1;
  const state = prune(readFileState(env), Date.now());
  state[destKey] = current;
  writeFileState(state, env);
  memory.set(destKey, current);
  return current.attempts;
}

export async function consumeOtpRecord(destKey, nonce, env) {
  if (usesPostgres(env)) {
    const pool = poolFor(env);
    await ensureTable(pool);
    const { rowCount } = await pool.query(
      `update guild_otp_challenges
          set consumed = true
        where dest_key = $1 and nonce = $2 and consumed = false`,
      [destKey, nonce],
    );
    return rowCount === 1;
  }
  const current = await readOtpRecord(destKey, env);
  if (!current || current.nonce !== nonce || current.consumed) return false;
  current.consumed = true;
  const state = prune(readFileState(env), Date.now());
  state[destKey] = current;
  writeFileState(state, env);
  memory.set(destKey, current);
  return true;
}
