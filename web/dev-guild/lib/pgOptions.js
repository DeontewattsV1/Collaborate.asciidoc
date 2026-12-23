import { readFileSync } from "node:fs";
import { join } from "node:path";
import tls from "node:tls";
import { fileURLToPath } from "node:url";
import { SUPABASE_ROOT_2021_PEM } from "./supabaseCa.js";

// Bundled public CAs (Amazon Root, Starfield, ISRG, Amazon RDS us-east-1).
// These extend Node's default trust store; they do not replace it.
export const BUNDLED_CA_PATH = fileURLToPath(new URL("../certs/supabase-ca.crt", import.meta.url));

function readCaFile(path) {
  if (!path) return "";
  try {
    const text = readFileSync(path, "utf8");
    return text.includes("BEGIN CERTIFICATE") ? text : "";
  } catch {
    return "";
  }
}

// Extra CA PEM material: NODE_EXTRA_CA_CERTS (same name Fly uses), then the
// bundled file, then a copy relative to process.cwd() for some serverless layouts.
export function extraPgCa(env = process.env) {
  const parts = [SUPABASE_ROOT_2021_PEM];
  const seen = new Set();
  const candidates = [
    String(env.NODE_EXTRA_CA_CERTS || "").trim(),
    BUNDLED_CA_PATH,
    join(process.cwd(), "certs", "supabase-ca.crt"),
  ];
  for (const path of candidates) {
    if (!path || seen.has(path)) continue;
    seen.add(path);
    const text = readCaFile(path);
    if (text) parts.push(text);
  }
  return parts;
}

// Force TLS only when the URI asks for it (sslmode=require/verify-*) or the
// host is a known remote pooler. Local CI Postgres
// (postgres://...@localhost:5432/..., no sslmode) does not speak SSL.
export function shouldUseSsl(connectionString) {
  const raw = String(connectionString || "");
  try {
    const url = new URL(raw);
    const mode = (url.searchParams.get("sslmode") || "").toLowerCase();
    if (mode === "disable") return false;
    if (mode === "require" || mode === "verify-ca" || mode === "verify-full") return true;
    const host = (url.hostname || "").toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "::1") return false;
    return host.includes("supabase.com") || host.includes("pooler") || host.includes("rds.amazonaws.com");
  } catch {
    return /sslmode=(require|verify-ca|verify-full)/i.test(raw);
  }
}

export function isTransactionPooler(connectionString) {
  if (!connectionString) return false;
  try {
    const url = new URL(connectionString);
    if (url.port === "6543") return true;
    const flag = url.searchParams.get("pgbouncer");
    return flag === "true" || flag === "1";
  } catch {
    return /:6543(?:[/?]|$)/.test(String(connectionString));
  }
}

// Pool/Client options for `pg`. Callers pass through `max` and timeouts.
// Transaction-pooler URLs (port 6543) default to a single connection, which
// is the safe serverless default (Supabase transaction mode + Vercel).
// Drop sslmode from the URI so `pg` does not let the query string overwrite
// the explicit `ssl.ca` object. Current pg treats sslmode=require as
// verify-full and would otherwise use only the default Mozilla store,
// which does not include Supabase Root 2021 CA.
export function stripSslMode(connectionString) {
  const s = String(connectionString);
  const q = s.indexOf("?");
  if (q === -1) return s;
  const base = s.slice(0, q);
  const params = new URLSearchParams(s.slice(q + 1));
  params.delete("sslmode");
  params.delete("sslrootcert");
  const qstr = params.toString();
  return qstr ? `${base}?${qstr}` : base;
}

export function pgPoolOptions(connectionString, extra = {}, env = process.env) {
  if (!connectionString) {
    throw new Error("pgPoolOptions requires a connection string");
  }
  const transaction = isTransactionPooler(connectionString);
  const useSsl = extra.ssl !== undefined ? Boolean(extra.ssl) : shouldUseSsl(connectionString);
  const extras = extraPgCa(env);
  let ssl;
  if (useSsl) {
    ssl = { rejectUnauthorized: extra.rejectUnauthorized !== false };
    if (extras.length) ssl.ca = [...tls.rootCertificates, ...extras];
  }
  return {
    connectionString: useSsl ? stripSslMode(connectionString) : connectionString,
    max: extra.max ?? (transaction ? 1 : 3),
    idleTimeoutMillis: extra.idleTimeoutMillis ?? 10_000,
    connectionTimeoutMillis: extra.connectionTimeoutMillis ?? 8_000,
    allowExitOnIdle: extra.allowExitOnIdle ?? true,
    ...(ssl ? { ssl } : {}),
    ...("maxUses" in extra ? { maxUses: extra.maxUses } : {}),
  };
}
