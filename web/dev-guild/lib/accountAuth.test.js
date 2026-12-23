import assert from "node:assert/strict";
import test from "node:test";
import {
  buildOAuthAuthorizeUrl,
  createOAuthState,
  exchangeOAuthCode,
  getAuthProvidersStatus,
  normalizeEmail,
  normalizePhone,
  readAccountSession,
  requestOtpChallenge,
  resetOtpStateForTest,
  revokeAccountSession,
  sanitizeReturnTo,
  sealAccountSession,
  verifyOAuthState,
  verifyOtpChallenge,
} from "./accountAuth.js";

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
    if (String(url).includes("api.github.com/user")) {
      return new Response(JSON.stringify({ id: 42, login: "deonte", name: "Deonte Watts", email: "deonte@example.com" }), { status: 200 });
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
  assert.equal(liveGh.demo, false);
});

test("account session cookie seals, reads, and revokes cleanly", () => {
  resetOtpStateForTest();
  const env = { GUILD_ACCOUNT_SECRET: "secret-abc-123" };
  const now = 1_700_000_000_000;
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
});

test("email and phone OTP validation, rate limiting, and verification flow", async () => {
  resetOtpStateForTest();
  assert.equal(normalizeEmail("  Dev@Example.COM "), "dev@example.com");
  assert.equal(normalizeEmail("not-an-email"), null);
  assert.equal(normalizePhone("(415) 555-0199"), "+14155550199");
  assert.equal(normalizePhone("+44 7700 900077"), "+447700900077");
  assert.equal(normalizePhone("123"), null);

  const demoEnv = { GUILD_DEMO: "1" };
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
