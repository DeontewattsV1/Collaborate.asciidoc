import assert from "node:assert/strict";
import test from "node:test";
import {
  GITHUB_OAUTH_SCOPE,
  completeGithubOAuth,
  createGithubOAuthState,
  githubAllowedUsers,
  githubAuthMethods,
  githubAuthorizeUrl,
  githubCallbackUrl,
  githubStateMatches,
  isGithubAuthEnabled,
  isGithubUserAllowed,
  publicOrigin,
} from "./githubAuth.js";

const enabledEnv = {
  GITHUB_OAUTH_CLIENT_ID: "client-id",
  GITHUB_OAUTH_CLIENT_SECRET: "client-secret",
  GUILD_GITHUB_ALLOWED_USERS: "DeontewattsV1, OtherUser",
  GUILD_OWNER_TOKEN: "owner-token-for-tests",
};

function jsonRes(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function mockFetch(handlers) {
  const calls = [];
  const fetchImpl = async (url, opts = {}) => {
    calls.push({ url: String(url), opts });
    const u = String(url);
    if (u.startsWith("https://github.com/login/oauth/access_token")) {
      return handlers.token(opts, calls.length);
    }
    if (u.startsWith("https://api.github.com/user")) {
      return handlers.user(opts, calls.length);
    }
    throw new Error(`unexpected fetch ${u}`);
  };
  fetchImpl.calls = calls;
  return fetchImpl;
}

test("GitHub sign-in stays off without id, secret, and a non-empty allowlist", () => {
  assert.equal(isGithubAuthEnabled({}), false);
  assert.equal(isGithubAuthEnabled({ GITHUB_OAUTH_CLIENT_ID: "id", GITHUB_OAUTH_CLIENT_SECRET: "secret" }), false);
  assert.equal(isGithubAuthEnabled({ ...enabledEnv, GITHUB_OAUTH_CLIENT_SECRET: "" }), false);
  assert.equal(isGithubAuthEnabled({ ...enabledEnv, GUILD_GITHUB_ALLOWED_USERS: " , " }), false);
  assert.equal(isGithubAuthEnabled(enabledEnv), true);
  assert.deepEqual(githubAuthMethods({ GUILD_DEMO: "1", ...enabledEnv }), { github: false, passphrase: false });
  assert.deepEqual(githubAuthMethods(enabledEnv), { github: true, passphrase: true });
  assert.deepEqual(githubAuthMethods({ GITHUB_OAUTH_CLIENT_ID: "id" }), { github: false, passphrase: false });
});

test("allowlist matches GitHub logins case-insensitively and ignores blanks", () => {
  assert.deepEqual(githubAllowedUsers(enabledEnv), ["deontewattsv1", "otheruser"]);
  assert.equal(isGithubUserAllowed("DeontewattsV1", enabledEnv), true);
  assert.equal(isGithubUserAllowed("DEONTEWATTSV1", enabledEnv), true);
  assert.equal(isGithubUserAllowed("otheruser", enabledEnv), true);
  assert.equal(isGithubUserAllowed("octocat", enabledEnv), false);
  assert.equal(isGithubUserAllowed("", enabledEnv), false);
  assert.equal(isGithubUserAllowed("anyone", { GUILD_GITHUB_ALLOWED_USERS: "" }), false);
});

test("OAuth state must match the HttpOnly cookie", () => {
  const state = createGithubOAuthState();
  assert.match(state, /^[A-Za-z0-9_-]{40,}$/);
  assert.notEqual(state, createGithubOAuthState());
  assert.equal(githubStateMatches(state, state), true);
  assert.equal(githubStateMatches(state, `${state}x`), false);
  assert.equal(githubStateMatches(state, "nope"), false);
  assert.equal(githubStateMatches("", ""), false);
  assert.equal(githubStateMatches(undefined, state), false);
});

test("authorize URL and public origin include the callback and scope", () => {
  const url = githubAuthorizeUrl({
    clientId: "client-id",
    redirectUri: "https://guild.example/api/auth/github/callback",
    state: "abc",
  });
  const parsed = new URL(url);
  assert.equal(parsed.origin, "https://github.com");
  assert.equal(parsed.pathname, "/login/oauth/authorize");
  assert.equal(parsed.searchParams.get("client_id"), "client-id");
  assert.equal(parsed.searchParams.get("redirect_uri"), "https://guild.example/api/auth/github/callback");
  assert.equal(parsed.searchParams.get("scope"), GITHUB_OAUTH_SCOPE);
  assert.equal(parsed.searchParams.get("state"), "abc");

  const request = {
    url: "http://127.0.0.1/api/auth/github",
    headers: new Headers({
      "x-forwarded-host": "collaborate-asciidoc.vercel.app",
      "x-forwarded-proto": "https",
    }),
  };
  assert.equal(publicOrigin(request), "https://collaborate-asciidoc.vercel.app");
  assert.equal(githubCallbackUrl(request), "https://collaborate-asciidoc.vercel.app/api/auth/github/callback");
});

test("completeGithubOAuth returns 404 when the feature is disabled and does not fetch", async () => {
  const fetchImpl = mockFetch({
    token: () => { throw new Error("should not fetch"); },
    user: () => { throw new Error("should not fetch"); },
  });
  const result = await completeGithubOAuth({
    code: "code",
    state: "state",
    cookieState: "state",
    redirectUri: "https://guild.example/api/auth/github/callback",
    env: { GITHUB_OAUTH_CLIENT_ID: "id" },
    fetchImpl,
  });
  assert.deepEqual(result, { ok: false, status: 404, error: "disabled" });
  assert.equal(fetchImpl.calls.length, 0);
});

test("completeGithubOAuth refuses a mismatched or missing state without contacting GitHub", async () => {
  const fetchImpl = mockFetch({
    token: () => { throw new Error("should not fetch"); },
    user: () => { throw new Error("should not fetch"); },
  });
  const bad = await completeGithubOAuth({
    code: "code",
    state: "one",
    cookieState: "two",
    redirectUri: "https://guild.example/api/auth/github/callback",
    env: enabledEnv,
    fetchImpl,
  });
  assert.deepEqual(bad, { ok: false, status: 400, error: "state" });
  const missing = await completeGithubOAuth({
    code: "code",
    state: "one",
    cookieState: "",
    redirectUri: "https://guild.example/api/auth/github/callback",
    env: enabledEnv,
    fetchImpl,
  });
  assert.deepEqual(missing, { ok: false, status: 400, error: "state" });
  assert.equal(fetchImpl.calls.length, 0);
});

test("completeGithubOAuth allows an allowlisted login and does not return the access token", async () => {
  const fetchImpl = mockFetch({
    token: () => jsonRes(200, { access_token: "gho_should_not_leak", token_type: "bearer", scope: "read:user" }),
    user: () => jsonRes(200, { login: "DeontewattsV1", id: 1 }),
  });
  const result = await completeGithubOAuth({
    code: "good-code",
    state: "s",
    cookieState: "s",
    redirectUri: "https://guild.example/api/auth/github/callback",
    env: enabledEnv,
    fetchImpl,
  });
  assert.deepEqual(result, { ok: true, login: "DeontewattsV1" });
  assert.equal("accessToken" in result, false);
  assert.equal(JSON.stringify(result).includes("gho_"), false);
  assert.equal(fetchImpl.calls.length, 2);
  const tokenBody = JSON.parse(fetchImpl.calls[0].opts.body);
  assert.equal(tokenBody.code, "good-code");
  assert.equal(tokenBody.client_id, "client-id");
  assert.equal(tokenBody.redirect_uri, "https://guild.example/api/auth/github/callback");
  assert.equal(fetchImpl.calls[1].opts.headers.Authorization, "Bearer gho_should_not_leak");
});

test("completeGithubOAuth denies a login that is not on the allowlist", async () => {
  const fetchImpl = mockFetch({
    token: () => jsonRes(200, { access_token: "gho_token" }),
    user: () => jsonRes(200, { login: "octocat" }),
  });
  const result = await completeGithubOAuth({
    code: "code",
    state: "s",
    cookieState: "s",
    redirectUri: "https://guild.example/api/auth/github/callback",
    env: enabledEnv,
    fetchImpl,
  });
  assert.deepEqual(result, { ok: false, status: 403, error: "denied" });
});

test("completeGithubOAuth treats a failed token or user lookup as a failed sign-in", async () => {
  const badToken = mockFetch({
    token: () => jsonRes(200, { error: "bad_verification_code" }),
    user: () => { throw new Error("should not fetch user"); },
  });
  assert.deepEqual(await completeGithubOAuth({
    code: "nope",
    state: "s",
    cookieState: "s",
    redirectUri: "https://guild.example/api/auth/github/callback",
    env: enabledEnv,
    fetchImpl: badToken,
  }), { ok: false, status: 401, error: "failed" });

  const badUser = mockFetch({
    token: () => jsonRes(200, { access_token: "gho_token" }),
    user: () => jsonRes(500, { message: "nope" }),
  });
  assert.deepEqual(await completeGithubOAuth({
    code: "code",
    state: "s",
    cookieState: "s",
    redirectUri: "https://guild.example/api/auth/github/callback",
    env: enabledEnv,
    fetchImpl: badUser,
  }), { ok: false, status: 401, error: "failed" });
});
