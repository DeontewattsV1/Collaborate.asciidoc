import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import tls from "node:tls";
import test from "node:test";
import {
  buildOAuthAuthorizeUrl,
  createOAuthState,
  exchangeOAuthCode,
  getAuthProvidersStatus,
  normalizeEmail,
  normalizePhone,
  oauthStateCookieOptions,
  readAccountSession,
  requestOtpChallenge,
  resetOtpStateForTest,
  revokeAccountSession,
  revokedAccountSidCountForTest,
  sanitizeReturnTo,
  sealAccountSession,
  verifyOAuthState,
  verifyOtpChallenge,
} from "./accountAuth.js";
import { checkGuildAuth, revokeAllSessions } from "./auth.js";
import { readOtpRecord, replaceOtpChallenge, restoreOtpRecord } from "./otpStore.js";

const sessionEnv = (extra = {}) => ({
  GUILD_SESSION_FILE: join(mkdtempSync(join(tmpdir(), "guild-acct-")), "s.json"),
  ...extra,
});

test("all 5 auth providers are reported with accurate configured/demo status", () => {
  const unconfiguredNonDemo = getAuthProvidersStatus({});
  assert.deepEqual(unconfiguredNonDemo.map((p) => p.id), ["github", "apple", "google", "email", "phone"]);
  assert.equal(unconfiguredNonDemo.every((p) => p.configured === false && p.available === false), true);

  const demoStatus = getAuthProvidersStatus({ GUILD_DEMO: "1" });
  assert.equal(demoStatus.every((p) => p.available === true && p.demoFallback === true), true);

  const configuredStatus = getAuthProvidersStatus({
    GITHUB_OAUTH_CLIENT_ID: "gh_id",
    GITHUB_OAUTH_CLIENT_SECRET: "gh_sec",
    APPLE_OAUTH_CLIENT_ID: "com.example.app",
    APPLE_OAUTH_CLIENT_SECRET: "apple_sec",
    GOOGLE_OAUTH_CLIENT_ID: "goog_id",
    GOOGLE_OAUTH_CLIENT_SECRET: "goog_sec",
    RESEND_API_KEY: "re_test_123",
    AUTH_EMAIL_FROM: "auth@example.com",
    TWILIO_ACCOUNT_SID: "AC123",
    TWILIO_AUTH_TOKEN: "tw_tok",
    TWILIO_FROM_NUMBER: "+14155550100",
  });
  assert.equal(configuredStatus.every((p) => p.configured === true && p.available === true && p.demoFallback === false), true);
});

test("OAuth authorize URLs and CSRF state validation work and reject mismatches/expiry", () => {
  const env = {
    GUILD_ACCOUNT_SECRET: "test-secret-key-1234",
    GITHUB_OAUTH_CLIENT_ID: "gh_client",
    GOOGLE_OAUTH_CLIENT_ID: "goog_client",
    APPLE_OAUTH_CLIENT_ID: "com.devguild.web",
  };
  const now = 1_700_000_000_000;
  const { nonce, sealed } = createOAuthState("github", { returnTo: "/?tab=integrations", env, now });

  const verified = verifyOAuthState(sealed, nonce, "github", { env, now: now + 60_000 });
  assert.deepEqual(verified, { provider: "github", returnTo: "/?tab=integrations" });

  // Wrong provider, wrong nonce, or expired state must fail
  assert.equal(verifyOAuthState(sealed, nonce, "google", { env, now }), null);
  assert.equal(verifyOAuthState(sealed, "wrong-nonce", "github", { env, now }), null);
  assert.equal(verifyOAuthState(sealed, nonce, "github", { env, now: now + 11 * 60 * 1000 }), null);

  // Open redirect protection
  assert.equal(sanitizeReturnTo("https://evil.example"), "/");
  assert.equal(sanitizeReturnTo("//evil.example"), "/");
  assert.equal(sanitizeReturnTo("/safe?a=1"), "/safe?a=1");
  assert.equal(sanitizeReturnTo("/\tevil.example"), "/");
  assert.equal(sanitizeReturnTo("/\n/evil.example"), "/");
  assert.equal(sanitizeReturnTo("/\\evil.example"), "/");
  assert.equal(oauthStateCookieOptions("apple", { configured: true }).sameSite, "none");
  assert.equal(oauthStateCookieOptions("apple", { configured: true }).secure, true);
  assert.equal(oauthStateCookieOptions("github", { configured: true }).sameSite, "lax");

  const ghUrl = buildOAuthAuthorizeUrl("github", { state: nonce, origin: "https://app.example", env });
  assert.match(ghUrl, /^https:\/\/github\.com\/login\/oauth\/authorize\?/);
  assert.match(ghUrl, /client_id=gh_client/);

  const googUrl = buildOAuthAuthorizeUrl("google", { state: nonce, origin: "https://app.example", env });
  assert.match(googUrl, /^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth\?/);

  const appleUrl = buildOAuthAuthorizeUrl("apple", { state: nonce, origin: "https://app.example", env });
  assert.match(appleUrl, /^https:\/\/appleid\.apple\.com\/auth\/authorize\?/);
  assert.match(appleUrl, /response_mode=form_post/);
});

test("OAuth code exchange works in demo mode and with mocked GitHub/Google/Apple fetch", async () => {
  const demoGh = await exchangeOAuthCode("github", "demo_ok", { origin: "http://localhost:3000", env: { GUILD_DEMO: "1" } });
  assert.equal(demoGh.provider, "github");
  assert.equal(demoGh.demo, true);

  await assert.rejects(
    () => exchangeOAuthCode("github", "code", { origin: "http://localhost:3000", env: {} }),
    /not configured/i,
  );

  const mockFetch = async (url) => {
    if (String(url).includes("github.com/login/oauth/access_token")) {
      return new Response(JSON.stringify({ access_token: "gho_mock" }), { status: 200 });
    }
    if (String(url).includes("api.github.com/user/emails")) {
      return new Response(JSON.stringify([
        { email: "hidden@example.com", primary: false, verified: false },
        { email: "deonte@example.com", primary: true, verified: true },
      ]), { status: 200 });
    }
    if (String(url).includes("api.github.com/user")) {
      return new Response(JSON.stringify({ id: 42, login: "deonte", name: "Deonte Watts", email: "unverified@example.com" }), { status: 200 });
    }
    throw new Error(`unexpected url ${url}`);
  };
  const liveGh = await exchangeOAuthCode("github", "real_code", {
    origin: "https://app.example",
    env: { GITHUB_OAUTH_CLIENT_ID: "id", GITHUB_OAUTH_CLIENT_SECRET: "sec" },
    fetchImpl: mockFetch,
  });
  assert.equal(liveGh.id, "github_42");
  assert.equal(liveGh.handle, "@deonte");
  assert.equal(liveGh.email, "deonte@example.com");
  assert.equal(liveGh.demo, false);

  const unverified = await exchangeOAuthCode("github", "real_code", {
    origin: "https://app.example",
    env: { GITHUB_OAUTH_CLIENT_ID: "id", GITHUB_OAUTH_CLIENT_SECRET: "sec" },
    fetchImpl: async (url) => {
      if (String(url).includes("access_token")) {
        return new Response(JSON.stringify({ access_token: "gho_mock" }), { status: 200 });
      }
      if (String(url).includes("/user/emails")) {
        return new Response(JSON.stringify([{ email: "nope@example.com", primary: true, verified: false }]), { status: 200 });
      }
      if (String(url).includes("api.github.com/user")) {
        return new Response(JSON.stringify({ id: 7, login: "octo", email: "nope@example.com" }), { status: 200 });
      }
      throw new Error(`unexpected url ${url}`);
    },
  });
  assert.equal(unverified.email, "");
});

test("account session cookie seals, reads, and revokes cleanly", () => {
  resetOtpStateForTest();
  const env = sessionEnv({ GUILD_ACCOUNT_SECRET: "secret-abc-123", GUILD_OWNER_TOKEN: "owner-token-for-tests-0123456789abcdef" });
  const now = Date.now();
  const sealed = sealAccountSession(
    { id: "github_42", provider: "github", name: "Deonte", email: "deonte@example.com" },
    { env, now },
  );
  assert.ok(sealed.length > 20);
  const read = readAccountSession(sealed, { env, now: now + 1000 });
  assert.equal(read.id, "github_42");
  assert.equal(read.provider, "github");
  assert.equal(readAccountSession(sealed, { env, now: now + 15 * 24 * 3600 * 1000 }), null);

  assert.equal(revokeAccountSession(sealed, { env, now: now + 1000 }), true);
  assert.equal(readAccountSession(sealed, { env, now: now + 1000 }), null);
  resetOtpStateForTest();
  assert.equal(readAccountSession(sealed, { env, now: now + 1000 }), null);

  const member = checkGuildAuth({
    jar: { get: (name) => (name === "guild_account" ? { value: sealAccountSession({ id: "github_42", provider: "github", name: "Deonte" }, { env, now }) } : undefined) },
    token: env.GUILD_OWNER_TOKEN,
    env,
  });
  assert.equal(member.ok, true);
  assert.equal(member.role, "member");
  assert.equal(member.participant.id, "github_42");

  const again = sealAccountSession({ id: "github_42", provider: "github", name: "Deonte" }, { env });
  revokeAllSessions(env);
  assert.equal(readAccountSession(again, { env }), null);
});

test("account logout state stays bounded", () => {
  resetOtpStateForTest();
  const env = sessionEnv({ GUILD_ACCOUNT_SECRET: "secret-abc-123" });
  const now = Date.now();
  for (let i = 0; i < 5001; i += 1) {
    const sealed = sealAccountSession({ id: `github_${i}`, provider: "github", name: "Member" }, { env, now });
    assert.equal(revokeAccountSession(sealed, { env, now }), true);
  }
  assert.equal(revokedAccountSidCountForTest() <= 5000, true);
});

test("email and phone OTP validation, rate limiting, and verification flow", async () => {
  resetOtpStateForTest();
  assert.equal(normalizeEmail("  Dev@Example.COM "), "dev@example.com");
  assert.equal(normalizeEmail("not-an-email"), null);
  assert.equal(normalizePhone("(415) 555-0199"), "+14155550199");
  assert.equal(normalizePhone("+44 7700 900077"), "+447700900077");
  assert.equal(normalizePhone("123"), null);

  const demoEnv = sessionEnv({ GUILD_DEMO: "1" });
  const t0 = 1_700_000_000_000;

  // Email OTP in demo mode returns a 6-digit demoCode
  const reqEmail = await requestOtpChallenge({
    channel: "email",
    destination: "dev@example.com",
    clientKey: "127.0.0.1",
    env: demoEnv,
    now: t0,
  });
  assert.equal(reqEmail.ok, true);
  assert.equal(reqEmail.demo, true);
  assert.match(reqEmail.demoCode, /^\d{6}$/);

  // Immediate resend hits 30s cooldown (429)
  const cooldown = await requestOtpChallenge({
    channel: "email",
    destination: "dev@example.com",
    clientKey: "127.0.0.1",
    env: demoEnv,
    now: t0 + 5_000,
  });
  assert.equal(cooldown.ok, false);
  assert.equal(cooldown.status, 429);
  assert.ok(cooldown.retryAfter >= 1);

  // Wrong code rejected
  const wrong = await verifyOtpChallenge({
    channel: "email",
    destination: "dev@example.com",
    code: reqEmail.demoCode === "000000" ? "111111" : "000000",
    challengeCookie: reqEmail.challengeCookie,
    env: demoEnv,
    now: t0 + 10_000,
  });
  assert.equal(wrong.ok, false);
  assert.equal(wrong.status, 401);

  // Correct code succeeds and consumes the challenge
  const okEmail = await verifyOtpChallenge({
    channel: "email",
    destination: "dev@example.com",
    code: reqEmail.demoCode,
    challengeCookie: wrong.challengeCookie || reqEmail.challengeCookie,
    env: demoEnv,
    now: t0 + 15_000,
  });
  assert.equal(okEmail.ok, true);
  assert.equal(okEmail.account.provider, "email");
  assert.equal(okEmail.account.email, "dev@example.com");

  // Replay fails
  const replay = await verifyOtpChallenge({
    channel: "email",
    destination: "dev@example.com",
    code: reqEmail.demoCode,
    challengeCookie: reqEmail.challengeCookie,
    env: demoEnv,
    now: t0 + 16_000,
  });
  assert.equal(replay.ok, false);

  // Phone OTP works too
  const reqPhone = await requestOtpChallenge({
    channel: "phone",
    destination: "+14155550199",
    clientKey: "127.0.0.1",
    env: demoEnv,
    now: t0 + 40_000,
  });
  assert.equal(reqPhone.ok, true);
  const okPhone = await verifyOtpChallenge({
    channel: "phone",
    destination: "+14155550199",
    code: reqPhone.demoCode,
    challengeCookie: reqPhone.challengeCookie,
    env: demoEnv,
    now: t0 + 41_000,
  });
  assert.equal(okPhone.ok, true);
  assert.equal(okPhone.account.provider, "phone");
  assert.equal(okPhone.account.phone, "+14155550199");

  // Non-demo unconfigured rejects with 503
  const blocked = await requestOtpChallenge({
    channel: "phone",
    destination: "+14155550199",
    clientKey: "127.0.0.2",
    env: {},
    now: t0 + 50_000,
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.status, 503);
});

test("OTP challenge cookies verify after process memory is cleared", async () => {
  resetOtpStateForTest();
  const env = sessionEnv({ GUILD_DEMO: "1" });
  const req = await requestOtpChallenge({
    channel: "email",
    destination: "cookie@example.com",
    clientKey: "cookie-client",
    env,
  });
  assert.equal(req.ok, true);
  assert.ok(req.challengeCookie);
  resetOtpStateForTest();
  const verified = await verifyOtpChallenge({
    channel: "email",
    destination: "cookie@example.com",
    code: req.demoCode,
    challengeCookie: req.challengeCookie,
    env,
  });
  assert.equal(verified.ok, true);
  resetOtpStateForTest();
  const replay = await verifyOtpChallenge({
    channel: "email",
    destination: "cookie@example.com",
    code: req.demoCode,
    challengeCookie: req.challengeCookie,
    env,
  });
  assert.equal(replay.ok, false);
});

test("OTP send reserves rate-limit capacity before the provider returns", async () => {
  resetOtpStateForTest();
  const env = sessionEnv({
    GUILD_ACCOUNT_SECRET: "secret-abc-123",
    RESEND_API_KEY: "re_test",
    AUTH_EMAIL_FROM: "auth@example.com",
  });
  let sends = 0;
  const fetchImpl = async () => {
    sends += 1;
    await new Promise((resolve) => setTimeout(resolve, 30));
    return new Response("{}", { status: 200 });
  };
  const first = requestOtpChallenge({
    channel: "email",
    destination: "burst@example.com",
    clientKey: "burst",
    env,
    fetchImpl,
  });
  const second = requestOtpChallenge({
    channel: "email",
    destination: "burst@example.com",
    clientKey: "burst",
    env,
    fetchImpl,
  });
  const [a, b] = await Promise.all([first, second]);
  const statuses = [a.status, b.status].sort();
  assert.deepEqual(statuses, [200, 429]);
  assert.equal(sends, 1);
});

test("OTP request refuses to send when no signing secret is configured", async () => {
  resetOtpStateForTest();
  let sends = 0;
  const result = await requestOtpChallenge({
    channel: "email",
    destination: "nosecret@example.com",
    clientKey: "nosecret",
    env: sessionEnv({ RESEND_API_KEY: "re_test", AUTH_EMAIL_FROM: "auth@example.com" }),
    fetchImpl: async () => {
      sends += 1;
      return new Response("{}", { status: 200 });
    },
  });
  assert.equal(result.status, 503);
  assert.equal(sends, 0);
});

test("OTP delivery failures do not echo the provider response", async () => {
  resetOtpStateForTest();
  const result = await requestOtpChallenge({
    channel: "email",
    destination: "fail@example.com",
    clientKey: "fail",
    env: sessionEnv({
      GUILD_ACCOUNT_SECRET: "secret-abc-123",
      RESEND_API_KEY: "re_test",
      AUTH_EMAIL_FROM: "auth@example.com",
    }),
    fetchImpl: async () => new Response("provider-secret-detail", { status: 500 }),
  });
  assert.equal(result.status, 502);
  assert.equal(result.error, "Could not send verification code.");
  assert.equal(String(result.error).includes("provider-secret-detail"), false);
});

function attachSmtpHandler(socket, received, mailFrom) {
  socket.write("220 localhost ESMTP\r\n");
  let buf = "";
  let dataMode = false;
  let authStep = 0;
  socket.on("data", (chunk) => {
    buf += chunk.toString("utf8");
    if (dataMode) {
      if (buf.includes("\r\n.\r\n")) {
        received.push(buf);
        dataMode = false;
        buf = "";
        socket.write("250 queued\r\n");
      }
      return;
    }
    const lines = buf.split("\r\n");
    buf = lines.pop() || "";
    for (const line of lines) {
      if (line.startsWith("EHLO")) socket.write("250-localhost\r\n250 AUTH LOGIN\r\n");
      else if (line === "AUTH LOGIN") {
        authStep = 1;
        socket.write("334 VXNlcm5hbWU6\r\n");
      } else if (authStep === 1) {
        authStep = 2;
        socket.write("334 UGFzc3dvcmQ6\r\n");
      } else if (authStep === 2) {
        authStep = 0;
        socket.write("235 ok\r\n");
      } else if (line === mailFrom) socket.write("250 ok\r\n");
      else if (line.startsWith("RCPT TO:")) socket.write("250 ok\r\n");
      else if (line === "DATA") {
        dataMode = true;
        socket.write("354 end with .\r\n");
      } else if (line === "QUIT") socket.write("221 bye\r\n");
      else socket.write("500 unexpected\r\n");
    }
  });
}

test("SMTP email delivery sends a verification code over TLS", async () => {
  resetOtpStateForTest();
  const dir = mkdtempSync(join(tmpdir(), "guild-smtp-"));
  const keyPath = join(dir, "key.pem");
  const certPath = join(dir, "cert.pem");
  execFileSync("openssl", [
    "req", "-x509", "-newkey", "rsa:2048", "-keyout", keyPath, "-out", certPath,
    "-days", "1", "-nodes", "-subj", "/CN=127.0.0.1",
    "-addext", "subjectAltName=IP:127.0.0.1",
  ], { stdio: "ignore" });
  const cert = readFileSync(certPath);
  const received = [];
  const server = tls.createServer({ key: readFileSync(keyPath), cert }, (socket) => {
    attachSmtpHandler(socket, received, "MAIL FROM:<auth@example.com>");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    const result = await requestOtpChallenge({
      channel: "email",
      destination: "smtp@example.com",
      clientKey: "smtp",
      env: sessionEnv({
        GUILD_ACCOUNT_SECRET: "secret-abc-123",
        SMTP_HOST: "127.0.0.1",
        SMTP_PORT: String(port),
        SMTP_SECURE: "1",
        SMTP_USER: "guild",
        SMTP_PASS: "secret",
        SMTP_CA: cert.toString(),
        AUTH_EMAIL_FROM: "Guild <auth@example.com>",
        SMTP_TIMEOUT_MS: "2000",
      }),
    });
    assert.equal(result.ok, true);
    assert.equal(received.length, 1);
    assert.match(received[0], /smtp@example.com/);
    assert.match(received[0], /From: Guild <auth@example.com>/);
    assert.match(received[0], /sign-in code/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("SMTP refuses to send credentials before TLS", async () => {
  resetOtpStateForTest();
  const server = net.createServer((socket) => {
    attachSmtpHandler(socket, [], "MAIL FROM:<auth@example.com>");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    const result = await requestOtpChallenge({
      channel: "email",
      destination: "smtp@example.com",
      clientKey: "smtp-plain",
      env: sessionEnv({
        GUILD_ACCOUNT_SECRET: "secret-abc-123",
        SMTP_HOST: "127.0.0.1",
        SMTP_PORT: String(port),
        SMTP_USER: "guild",
        SMTP_PASS: "secret",
        AUTH_EMAIL_FROM: "auth@example.com",
        SMTP_TIMEOUT_MS: "2000",
      }),
    });
    assert.equal(result.ok, false);
    assert.equal(result.status, 502);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("a resent OTP rejects the previous challenge cookie", async () => {
  resetOtpStateForTest();
  const env = sessionEnv({ GUILD_DEMO: "1" });
  const first = await requestOtpChallenge({
    channel: "email",
    destination: "again@example.com",
    clientKey: "again",
    env,
  });
  const second = await requestOtpChallenge({
    channel: "email",
    destination: "again@example.com",
    clientKey: "again",
    env,
    now: Date.now() + 31_000,
  });
  assert.equal(second.ok, true);
  const stale = await verifyOtpChallenge({
    channel: "email",
    destination: "again@example.com",
    code: first.demoCode,
    challengeCookie: first.challengeCookie,
    env,
  });
  assert.equal(stale.ok, false);
  const fresh = await verifyOtpChallenge({
    channel: "email",
    destination: "again@example.com",
    code: second.demoCode,
    challengeCookie: second.challengeCookie,
    env,
  });
  assert.equal(fresh.ok, true);
});

test("replaying the original OTP cookie does not reset failed attempts", async () => {
  resetOtpStateForTest();
  const env = sessionEnv({ GUILD_DEMO: "1" });
  const req = await requestOtpChallenge({
    channel: "email",
    destination: "attempts@example.com",
    clientKey: "attempts",
    env,
  });
  const wrong = req.demoCode === "000000" ? "111111" : "000000";
  for (let i = 0; i < 5; i += 1) {
    const attempt = await verifyOtpChallenge({
      channel: "email",
      destination: "attempts@example.com",
      code: wrong,
      challengeCookie: req.challengeCookie,
      env,
    });
    assert.equal(attempt.ok, false);
  }
  const locked = await verifyOtpChallenge({
    channel: "email",
    destination: "attempts@example.com",
    code: req.demoCode,
    challengeCookie: req.challengeCookie,
    env,
  });
  assert.equal(locked.ok, false);
});

test("concurrent OTP verifies consume a code only once", async () => {
  resetOtpStateForTest();
  const env = sessionEnv({ GUILD_DEMO: "1" });
  const req = await requestOtpChallenge({
    channel: "email",
    destination: "once@example.com",
    clientKey: "once",
    env,
  });
  const results = await Promise.all([0, 1, 2, 3].map(() => verifyOtpChallenge({
    channel: "email",
    destination: "once@example.com",
    code: req.demoCode,
    challengeCookie: req.challengeCookie,
    env,
  })));
  assert.equal(results.filter((result) => result.ok).length, 1);
});

test("concurrent OTP guesses cannot exceed the attempt cap", async () => {
  resetOtpStateForTest();
  const env = sessionEnv({ GUILD_DEMO: "1" });
  const req = await requestOtpChallenge({
    channel: "email",
    destination: "cap@example.com",
    clientKey: "cap",
    env,
  });
  const wrong = req.demoCode === "000000" ? "111111" : "000000";
  const guesses = await Promise.all(Array.from({ length: 12 }, () => verifyOtpChallenge({
    channel: "email",
    destination: "cap@example.com",
    code: wrong,
    challengeCookie: req.challengeCookie,
    env,
  })));
  assert.equal(guesses.every((result) => result.ok === false), true);
  const stored = JSON.parse(readFileSync(`${env.GUILD_SESSION_FILE}.otp.json`, "utf8"));
  assert.equal(stored["email:cap@example.com"].attempts, 5);
  const locked = await verifyOtpChallenge({
    channel: "email",
    destination: "cap@example.com",
    code: req.demoCode,
    challengeCookie: req.challengeCookie,
    env,
  });
  assert.equal(locked.ok, false);
});

test("a failed resend does not restore over a newer OTP nonce", async () => {
  const env = sessionEnv({ GUILD_DEMO: "1" });
  const key = "email:cas@example.com";
  await replaceOtpChallenge(key, { nonce: "newer-nonce", expiresAt: Date.now() + 60_000 }, env);
  const restored = await restoreOtpRecord(
    key,
    { nonce: "older-nonce", attempts: 1, expiresAt: Date.now() + 60_000, consumed: false },
    env,
    "failed-resend-nonce",
  );
  assert.equal(restored, false);
  const current = await readOtpRecord(key, env);
  assert.equal(current.nonce, "newer-nonce");
});

test("a failed OTP resend keeps the previously delivered code", async () => {
  resetOtpStateForTest();
  const env = sessionEnv({
    GUILD_ACCOUNT_SECRET: "secret-abc-123",
    RESEND_API_KEY: "re_test",
    AUTH_EMAIL_FROM: "auth@example.com",
  });
  let sends = 0;
  let delivered = "";
  const fetchImpl = async (_url, init) => {
    sends += 1;
    if (sends === 1) {
      const body = JSON.parse(String(init.body));
      delivered = String(body.text || body.html || "").match(/\d{6}/)?.[0] || "";
      return new Response("{}", { status: 200 });
    }
    return new Response("nope", { status: 500 });
  };
  const first = await requestOtpChallenge({
    channel: "email",
    destination: "keep@example.com",
    clientKey: "keep",
    env,
    fetchImpl,
  });
  assert.equal(first.ok, true);
  assert.match(delivered, /^\d{6}$/);
  const failed = await requestOtpChallenge({
    channel: "email",
    destination: "keep@example.com",
    clientKey: "keep",
    env,
    now: Date.now() + 31_000,
    fetchImpl,
  });
  assert.equal(failed.ok, false);
  assert.equal(failed.status, 502);
  const verified = await verifyOtpChallenge({
    channel: "email",
    destination: "keep@example.com",
    code: delivered,
    challengeCookie: first.challengeCookie,
    env,
    fetchImpl,
  });
  assert.equal(verified.ok, true);
});

test("a failed OTP directory create does not stall the next request", async () => {
  resetOtpStateForTest();
  const blocker = join(mkdtempSync(join(tmpdir(), "guild-acct-")), "not-a-dir");
  writeFileSync(blocker, "blocked");
  const blocked = await requestOtpChallenge({
    channel: "email",
    destination: "stall@example.com",
    clientKey: "stall",
    env: sessionEnv({ GUILD_DEMO: "1", GUILD_SESSION_FILE: join(blocker, "s.json") }),
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.status, 503);
  const again = await Promise.race([
    requestOtpChallenge({
      channel: "email",
      destination: "stall-again@example.com",
      clientKey: "stall-2",
      env: sessionEnv({ GUILD_DEMO: "1", GUILD_SESSION_FILE: join(blocker, "s.json") }),
    }),
    new Promise((_, reject) => setTimeout(() => reject(new Error("OTP store stayed blocked")), 1000)),
  ]);
  assert.equal(again.ok, false);
  assert.equal(again.status, 503);
});

test("the first OTP request creates a missing session directory", async () => {
  resetOtpStateForTest();
  const parent = join(mkdtempSync(join(tmpdir(), "guild-acct-")), "missing", "nested");
  const env = sessionEnv({ GUILD_DEMO: "1", GUILD_SESSION_FILE: join(parent, "s.json") });
  const req = await requestOtpChallenge({
    channel: "email",
    destination: "nested@example.com",
    clientKey: "nested",
    env,
  });
  assert.equal(req.ok, true);
  const verified = await verifyOtpChallenge({
    channel: "email",
    destination: "nested@example.com",
    code: req.demoCode,
    challengeCookie: req.challengeCookie,
    env,
  });
  assert.equal(verified.ok, true);
});

test("demo OTP still verifies when the local challenge file is missing", async () => {
  resetOtpStateForTest();
  const env = sessionEnv({ GUILD_DEMO: "1", GUILD_STORE: "postgres", DATABASE_URL: "postgres://unused" });
  const req = await requestOtpChallenge({
    channel: "email",
    destination: "demo-isolate@example.com",
    clientKey: "demo-isolate",
    env,
  });
  assert.equal(req.ok, true);
  unlinkSync(`${env.GUILD_SESSION_FILE}.otp.json`);
  resetOtpStateForTest();
  const verified = await verifyOtpChallenge({
    channel: "email",
    destination: "demo-isolate@example.com",
    code: req.demoCode,
    challengeCookie: req.challengeCookie,
    env,
  });
  assert.equal(verified.ok, true);
  assert.equal(verified.account.demo, true);
});
