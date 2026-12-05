import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

// Six-digit PIN sign-in. The PIN is never stored: the server holds only
// GUILD_PIN_HASH = "scrypt1:<salt>:<hash>" (base64url). The PIN is first
// peppered with HMAC-SHA256 keyed by GUILD_OWNER_TOKEN, then run through scrypt
// with a random salt, so a leaked hash alone can not be brute-forced offline
// (a six-digit PIN has only a million values). Changing GUILD_OWNER_TOKEN
// therefore also needs a fresh hash (scripts/hash-pin.mjs).

export const PIN_LENGTH = 6;
const PIN_RE = /^\d{6}$/;
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const FORMAT = "scrypt1";

function pepper(pin, ownerToken) {
  return createHmac("sha256", String(ownerToken)).update(`guild-pin-v1:${pin}`, "utf8").digest();
}

export function isPinFormat(pin) {
  return PIN_RE.test(String(pin ?? ""));
}

export function hashPin(pin, ownerToken, salt = randomBytes(16)) {
  if (!isPinFormat(pin)) throw new Error("PIN must be exactly six digits");
  if (!ownerToken) throw new Error("GUILD_OWNER_TOKEN is required to hash a PIN");
  const derived = scryptSync(pepper(pin, ownerToken), salt, 32, SCRYPT);
  return `${FORMAT}:${salt.toString("base64url")}:${derived.toString("base64url")}`;
}

function parse(stored) {
  const parts = String(stored || "").trim().split(":");
  if (parts.length !== 3 || parts[0] !== FORMAT) return null;
  try {
    const salt = Buffer.from(parts[1], "base64url");
    const hash = Buffer.from(parts[2], "base64url");
    return salt.length >= 8 && hash.length === 32 ? { salt, hash } : null;
  } catch {
    return null;
  }
}

export function getPinHash(env) {
  return String((env || process.env).GUILD_PIN_HASH || "").trim();
}

// PIN sign-in is on only when a well-formed hash and the session key exist.
export function isPinAuthEnabled(env) {
  const source = env || process.env;
  return Boolean(parse(getPinHash(source)) && String(source.GUILD_OWNER_TOKEN || source.GUILD_ACCESS_CODE || "").trim());
}

export function pinAuthMethods(env) {
  return { pin: isPinAuthEnabled(env) };
}

// Constant-time check. A malformed attempt still pays for a full scrypt run
// so timing does not reveal whether the format was right.
export function verifyPin(given, env) {
  const source = env || process.env;
  const ownerToken = String(source.GUILD_OWNER_TOKEN || source.GUILD_ACCESS_CODE || "").trim();
  const stored = parse(getPinHash(source));
  if (!stored || !ownerToken) return false;
  const wellFormed = isPinFormat(given);
  const candidate = scryptSync(pepper(wellFormed ? given : "000000", ownerToken), stored.salt, 32, SCRYPT);
  const same = timingSafeEqual(candidate, stored.hash);
  return same && wellFormed;
}
