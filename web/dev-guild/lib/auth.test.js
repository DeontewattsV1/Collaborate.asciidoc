import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  LOGIN_GLOBAL_MAX_FAILURES,
  LOGIN_MAX_FAILURES,
  OWNER_SESSION_SECONDS,
  checkGuildAuth,
  clearLoginFailures,
  inviteCodeFor,
  isOwnerCookie,
  loginClientKey,
  loginRetryAfter,
  readInviteSession,
  readInviteSessionIds,
  readOwnerSession,
  recordLoginFailure,
  resetLoginThrottleForTest,
  revokeAllSessions,
  revokeSession,
  sealInviteSession,
  sealOwner,
} from "./auth.js";

const TOKEN = "owner-token-for-tests-0123456789abcdef";
const envFor = (extra = {}) => ({ GUILD_SESSION_FILE: join(mkdtempSync(join(tmpdir(), "guild-sess-")), "s.json"), ...extra });
const jarWith = (cookies) => ({ get: (name) => (cookies[name] ? { value: cookies[name] } : undefined) });

test("owner sessions are unique per sign-in and verify on the server", () => {
  const env = envFor();
  const a = sealOwner(TOKEN, { env });
  const b = sealOwner(TOKEN, { env });
  assert.notEqual(a, b);
  assert.ok(isOwnerCookie(a, TOKEN, { env }));
  assert.equal(isOwnerCookie(a, "another-token", { env }), false);
  const auth = checkGuildAuth({ jar: jarWith({ guild_session: a }), token: TOKEN, env });
  assert.equal(auth.role, "owner");
});

test("owner sessions expire server-side", () => {
  const env = envFor();
  const now = Date.now();
  const raw = sealOwner(TOKEN, { env, now });
  assert.ok(isOwnerCookie(raw, TOKEN, { env, now: now + 1000 }));
  assert.equal(isOwnerCookie(raw, TOKEN, { env, now: now + OWNER_SESSION_SECONDS * 1000 + 1 }), false);
});

test("the legacy never-expiring HMAC cookie is refused", async () => {
  const { createHmac, scryptSync } = await import("node:crypto");
  const legacy = createHmac("sha256", scryptSync(TOKEN, "dev-guild-kdf-v1", 32)).update("dev-guild-owner").digest("hex");
  assert.equal(isOwnerCookie(legacy, TOKEN, { env: envFor() }), false);
});

test("logout revokes one session; everywhere revokes all earlier sessions", () => {
  const env = envFor();
  const now = Date.now();
  const one = sealOwner(TOKEN, { env, now: now - 5000 });
  const two = sealOwner(TOKEN, { env, now: now - 5000 });
  const s = readOwnerSession(one, TOKEN, { env });
  revokeSession(s.sid, s.exp, env);
  assert.equal(isOwnerCookie(one, TOKEN, { env }), false);
  assert.ok(isOwnerCookie(two, TOKEN, { env }));
  revokeAllSessions(env, now);
  assert.equal(isOwnerCookie(two, TOKEN, { env }), false);
  assert.ok(isOwnerCookie(sealOwner(TOKEN, { env, now: now + 1 }), TOKEN, { env }));
});

test("changing GUILD_SESSION_EPOCH revokes sessions and rotates the invite code", () => {
  const env1 = envFor();
  const env2 = { ...env1, GUILD_SESSION_EPOCH: "2" };
  const raw = sealOwner(TOKEN, { env: env1 });
  assert.equal(isOwnerCookie(raw, TOKEN, { env: env2 }), false);
  assert.notEqual(inviteCodeFor(TOKEN, env1), inviteCodeFor(TOKEN, env2));
  assert.equal(inviteCodeFor(TOKEN, env1), inviteCodeFor(TOKEN, {}), "default epoch keeps existing invite links");
});

test("invite sessions expire, can be revoked and keep the participant shape", () => {
  const env = envFor();
  const now = Date.now();
  const code = inviteCodeFor(TOKEN, env);
  const raw = sealInviteSession({ code, id: "bot", name: "Bot", kind: "agent" }, TOKEN, { env, now });
  assert.deepEqual(readInviteSession(raw, TOKEN, { env }), { code, id: "bot", name: "Bot", kind: "agent" });
  assert.equal(readInviteSession(raw, TOKEN, { env, now: now + 31 * 24 * 3600 * 1000 }), null);
  const ids = readInviteSessionIds(raw, TOKEN, { env });
  revokeSession(ids.sid, ids.exp, env);
  assert.equal(readInviteSession(raw, TOKEN, { env }), null);
});

test("owner bearer token still signs scripts in and verified account sessions map to member", async () => {
  const env = envFor({ GUILD_ACCOUNT_SECRET: TOKEN });
  const auth = checkGuildAuth({ jar: null, token: TOKEN, authHeader: `Bearer ${TOKEN}`, env });
  assert.equal(auth.role, "owner");

  const { ACCOUNT_COOKIE_NAME, sealAccountSession } = await import("./accountAuth.js");
  const acctCookie = sealAccountSession({ id: "gh_42", name: "Ada", provider: "github", email: "ada@example.com" }, { env });
  const acctAuth = checkGuildAuth({ jar: jarWith({ [ACCOUNT_COOKIE_NAME]: acctCookie }), token: TOKEN, env });
  assert.equal(acctAuth.ok, true);
  assert.equal(acctAuth.role, "member");
  assert.equal(acctAuth.participant.id, "gh_42");
});

test("wrong PINs lock the client out with exponential backoff", () => {
  resetLoginThrottleForTest();
  const now = Date.now();
  for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) {
    assert.equal(loginRetryAfter("1.2.3.4", now), 0);
    recordLoginFailure("1.2.3.4", now);
  }
  assert.equal(loginRetryAfter("1.2.3.4", now), 0, "four misses are still allowed");
  recordLoginFailure("1.2.3.4", now);
  assert.equal(loginRetryAfter("1.2.3.4", now), 30, "fifth miss locks for 30s");
  assert.equal(loginRetryAfter("5.6.7.8", now), 0, "another client is not blocked");
  recordLoginFailure("1.2.3.4", now + 31_000);
  assert.equal(loginRetryAfter("1.2.3.4", now + 31_000), 60, "next miss doubles the lock");
  recordLoginFailure("1.2.3.4", now + 100_000);
  assert.equal(loginRetryAfter("1.2.3.4", now + 100_000), 120);
  assert.equal(loginRetryAfter("1.2.3.4", now + 100_000 + 121_000), 0, "lock expires");
  for (let i = 0; i < 40; i++) recordLoginFailure("1.2.3.4", now + 200_000);
  assert.equal(loginRetryAfter("1.2.3.4", now + 200_000), 3600, "lock is capped at one hour");
  resetLoginThrottleForTest();
  for (let i = 0; i < LOGIN_MAX_FAILURES; i++) recordLoginFailure("9.9.9.9", now);
  assert.ok(loginRetryAfter("9.9.9.9", now) > 0);
  assert.equal(loginRetryAfter("9.9.9.9", now + 31_000), 0);
  clearLoginFailures("9.9.9.9");
  for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) recordLoginFailure("9.9.9.9", now + 40_000);
  assert.equal(loginRetryAfter("9.9.9.9", now + 40_000), 0, "a correct PIN resets the client's count");
  resetLoginThrottleForTest();
});

test("address rotation trips the global lockout", () => {
  resetLoginThrottleForTest();
  const now = Date.now();
  for (let i = 0; i < LOGIN_GLOBAL_MAX_FAILURES; i++) recordLoginFailure(`10.0.0.${i}`, now);
  assert.ok(loginRetryAfter("203.0.113.77", now) > 0, "a brand-new client is blocked too");
  resetLoginThrottleForTest();
});

test("login throttle keys IPv4 by address and IPv6 by /64", () => {
  const req = (ip) => ({ headers: new Headers({ "fly-client-ip": ip }) });
  assert.equal(loginClientKey(req("203.0.113.9")), "203.0.113.9");
  assert.equal(loginClientKey(req("2a09:bac5:670c:4aa::77:46")), "2a09:bac5:670c:4aa::/64");
  assert.equal(loginClientKey(req("2a09:bac5:670c:4aa::77:c4")), "2a09:bac5:670c:4aa::/64");
  assert.equal(loginClientKey(req("2001:db8::1")), "2001:db8:0:0::/64");
  assert.equal(loginClientKey({ headers: new Headers() }), "local");
});

