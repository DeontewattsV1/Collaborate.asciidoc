import { NextResponse } from "next/server";
import { getOwnerToken } from "../../../../lib/auth.js";
import { isDemoMode } from "../../../../lib/demo.js";
import {
  GITHUB_OAUTH_STATE_COOKIE,
  GITHUB_OAUTH_STATE_SECONDS,
  createGithubOAuthState,
  githubAuthorizeUrl,
  githubCallbackUrl,
  githubStateCookieOptions,
  isGithubAuthEnabled,
} from "../../../../lib/githubAuth.js";

export const dynamic = "force-dynamic";

export async function GET(request) {
  if (isDemoMode()) {
    return NextResponse.json({ error: "Sign-in is disabled in public demo mode." }, { status: 401 });
  }
  if (!isGithubAuthEnabled()) {
    return NextResponse.json({ error: "GitHub sign-in is not enabled." }, { status: 404 });
  }
  if (!getOwnerToken()) {
    return NextResponse.json({ error: "The server has no owner passphrase yet." }, { status: 503 });
  }
  const state = createGithubOAuthState();
  const url = githubAuthorizeUrl({
    clientId: String(process.env.GITHUB_OAUTH_CLIENT_ID || "").trim(),
    redirectUri: githubCallbackUrl(request),
    state,
  });
  const res = NextResponse.redirect(url);
  res.cookies.set(GITHUB_OAUTH_STATE_COOKIE, state, githubStateCookieOptions(GITHUB_OAUTH_STATE_SECONDS));
  return res;
}
