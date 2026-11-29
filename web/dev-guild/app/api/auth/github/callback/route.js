import { NextResponse } from "next/server";
import {
  OWNER_SESSION_SECONDS,
  clearLoginFailures,
  cookieOptions,
  getOwnerName,
  getOwnerToken,
  loginClientKey,
  loginRetryAfter,
  recordLoginFailure,
  sealOwner,
} from "../../../../../lib/auth.js";
import { isDemoMode } from "../../../../../lib/demo.js";
import { roomDb } from "../../../../../lib/rooms/http.js";
import { usesPostgres } from "../../../../../lib/store.js";
import { OWNER_IDENTITY_ID } from "../../../../../lib/rooms/authz.js";
import { linkGuildSessionIdentity } from "../../../../../lib/rooms/sessionIdentity.js";
import {
  GITHUB_OAUTH_STATE_COOKIE,
  completeGithubOAuth,
  githubCallbackUrl,
  githubStateCookieOptions,
  isGithubAuthEnabled,
  publicOrigin,
} from "../../../../../lib/githubAuth.js";

export const dynamic = "force-dynamic";

function clearStateCookie(res) {
  res.cookies.set(GITHUB_OAUTH_STATE_COOKIE, "", { ...githubStateCookieOptions(0), maxAge: 0 });
  return res;
}

function redirectHome(request, loginError) {
  const dest = new URL("/", `${publicOrigin(request)}/`);
  if (loginError) dest.searchParams.set("login_error", loginError);
  return clearStateCookie(NextResponse.redirect(dest));
}

export async function GET(request) {
  if (isDemoMode()) {
    return NextResponse.json({ error: "Sign-in is disabled in public demo mode." }, { status: 401 });
  }
  if (!isGithubAuthEnabled()) {
    return NextResponse.json({ error: "GitHub sign-in is not enabled." }, { status: 404 });
  }
  const token = getOwnerToken();
  if (!token) {
    return NextResponse.json({ error: "The server has no owner passphrase yet." }, { status: 503 });
  }

  const params = new URL(request.url).searchParams;
  if (params.get("error")) {
    return redirectHome(request, params.get("error") === "access_denied" ? "cancelled" : "failed");
  }

  const client = loginClientKey(request);
  const retryAfter = loginRetryAfter(client);
  if (retryAfter) {
    const res = redirectHome(request, "throttled");
    res.headers.set("Retry-After", String(retryAfter));
    return res;
  }

  const result = await completeGithubOAuth({
    code: params.get("code"),
    state: params.get("state"),
    cookieState: request.cookies.get(GITHUB_OAUTH_STATE_COOKIE)?.value || "",
    redirectUri: githubCallbackUrl(request),
  });
  if (!result.ok) {
    if (result.error !== "disabled") recordLoginFailure(client);
    return redirectHome(request, result.error === "disabled" ? "failed" : result.error);
  }

  clearLoginFailures(client);
  try {
    await linkGuildSessionIdentity({
      id: OWNER_IDENTITY_ID,
      displayName: getOwnerName(),
      ownerToken: token,
      role: "owner",
      db: usesPostgres() ? roomDb() : undefined,
    });
  } catch {
    return redirectHome(request, "failed");
  }
  const res = redirectHome(request);
  res.cookies.set("guild_session", sealOwner(token), cookieOptions(OWNER_SESSION_SECONDS));
  return res;
}
