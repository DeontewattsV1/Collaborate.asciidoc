import { randomBytes, timingSafeEqual } from "crypto";
import { cookieOptions, getOwnerToken } from "./auth.js";
import { isDemoMode } from "./demo.js";

export const GITHUB_OAUTH_STATE_COOKIE = "guild_oauth_state";
export const GITHUB_OAUTH_STATE_SECONDS = 10 * 60;
export const GITHUB_OAUTH_SCOPE = "read:user";
const TOKEN_URL = "https://github.com/login/oauth/access_token";
const AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
const USER_URL = "https://api.github.com/user";
const FETCH_MS = 10_000;

function read(env, name) {
  return String((env || process.env)[name] || "").trim();
}

// Comma-separated GitHub logins allowed to become the owner. Empty means
// nobody is allowed, and GitHub sign-in stays disabled.
export function githubAllowedUsers(env) {
  return read(env, "GUILD_GITHUB_ALLOWED_USERS")
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
}

export function isGithubUserAllowed(login, env) {
  const name = String(login || "").trim().toLowerCase();
  return Boolean(name) && githubAllowedUsers(env).includes(name);
}

// GitHub sign-in is on only when the OAuth app credentials and a non-empty
// allowlist are all set. Demo mode and a missing owner token keep it off
// at the routes; this helper is just the env gate.
export function isGithubAuthEnabled(env) {
  const source = env || process.env;
  return Boolean(
    read(source, "GITHUB_OAUTH_CLIENT_ID")
    && read(source, "GITHUB_OAUTH_CLIENT_SECRET")
    && githubAllowedUsers(source).length,
  );
}

export function githubAuthMethods(env) {
  const source = env || process.env;
  if (isDemoMode(source)) return { github: false, passphrase: false };
  return {
    github: isGithubAuthEnabled(source),
    passphrase: Boolean(getOwnerToken(source)),
  };
}

export function createGithubOAuthState() {
  return randomBytes(32).toString("base64url");
}

export function githubStateMatches(cookieState, queryState) {
  const a = Buffer.from(String(cookieState || ""));
  const b = Buffer.from(String(queryState || ""));
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

export function githubStateCookieOptions(maxAge = GITHUB_OAUTH_STATE_SECONDS) {
  return cookieOptions(maxAge);
}

export function publicOrigin(request) {
  const url = new URL(request.url);
  const hostHeader = request.headers.get("x-forwarded-host") || request.headers.get("host") || url.host;
  const host = hostHeader.split(",")[0].trim();
  const protoHeader = request.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
  const proto = protoHeader.split(",")[0].trim() || "https";
  return `${proto}://${host}`;
}

export function githubCallbackUrl(request) {
  return `${publicOrigin(request)}/api/auth/github/callback`;
}

export function githubAuthorizeUrl({ clientId, redirectUri, state }) {
  const url = new URL(AUTHORIZE_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", GITHUB_OAUTH_SCOPE);
  url.searchParams.set("state", state);
  return url.toString();
}

async function readJson(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

// Exchange the code, load the GitHub user, and check the allowlist.
// The access token is used only for that user call and is not returned.
export async function completeGithubOAuth({
  code,
  state,
  cookieState,
  redirectUri,
  env,
  fetchImpl = globalThis.fetch,
}) {
  const source = env || process.env;
  if (!isGithubAuthEnabled(source)) {
    return { ok: false, status: 404, error: "disabled" };
  }
  if (!githubStateMatches(cookieState, state)) {
    return { ok: false, status: 400, error: "state" };
  }
  const rawCode = String(code || "").trim();
  if (!rawCode) {
    return { ok: false, status: 400, error: "failed" };
  }

  let tokenRes;
  try {
    tokenRes = await fetchImpl(TOKEN_URL, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: read(source, "GITHUB_OAUTH_CLIENT_ID"),
        client_secret: read(source, "GITHUB_OAUTH_CLIENT_SECRET"),
        code: rawCode,
        redirect_uri: redirectUri,
      }),
      signal: AbortSignal.timeout(FETCH_MS),
    });
  } catch {
    return { ok: false, status: 502, error: "failed" };
  }
  const tokenBody = await readJson(tokenRes);
  const accessToken = String(tokenBody.access_token || "");
  if (!tokenRes.ok || !accessToken || tokenBody.error) {
    return { ok: false, status: 401, error: "failed" };
  }

  let userRes;
  try {
    userRes = await fetchImpl(USER_URL, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": "Collaborate.asciidoc",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      signal: AbortSignal.timeout(FETCH_MS),
    });
  } catch {
    return { ok: false, status: 502, error: "failed" };
  }
  const user = await readJson(userRes);
  const login = String(user.login || "").trim();
  if (!userRes.ok || !login) {
    return { ok: false, status: 401, error: "failed" };
  }
  if (!isGithubUserAllowed(login, source)) {
    return { ok: false, status: 403, error: "denied" };
  }
  return { ok: true, login };
}
