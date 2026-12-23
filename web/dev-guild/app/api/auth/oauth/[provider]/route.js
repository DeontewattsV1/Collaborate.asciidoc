import { NextResponse } from "next/server";
import {
  OAUTH_STATE_COOKIE_NAME,
  OAUTH_STATE_SECONDS,
  buildOAuthAuthorizeUrl,
  createOAuthState,
  oauthStateCookieOptions,
  isProviderConfigured,
  oauthCallbackUrl,
  resolvePublicOrigin,
  sanitizeReturnTo,
} from "../../../../../lib/accountAuth.js";
import { isDemoMode } from "../../../../../lib/demo.js";

export const dynamic = "force-dynamic";

const VALID_OAUTH = new Set(["github", "apple", "google"]);

export async function GET(request, context) {
  const params = await context.params;
  const provider = String(params?.provider || "").toLowerCase();
  if (!VALID_OAUTH.has(provider)) {
    return NextResponse.json(
      { error: "Unsupported OAuth provider." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const configured = isProviderConfigured(provider);
  const demo = isDemoMode();
  if (!configured && !demo) {
    return NextResponse.json(
      { error: `${provider} OAuth is not configured on this server.`, provider, configured: false },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const url = new URL(request.url);
  const returnTo = sanitizeReturnTo(url.searchParams.get("returnTo") || "/");
  const origin = resolvePublicOrigin(request);
  let nonce;
  let sealed;
  try {
    ({ nonce, sealed } = createOAuthState(provider, { returnTo }));
  } catch {
    return NextResponse.json(
      { error: "Session signing secret is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  let target;
  if (configured) {
    target = buildOAuthAuthorizeUrl(provider, { state: nonce, origin });
  } else {
    const cb = new URL(oauthCallbackUrl(provider, origin));
    cb.searchParams.set("code", "demo_ok");
    cb.searchParams.set("state", nonce);
    cb.searchParams.set("demo", "1");
    target = cb.toString();
  }

  const res = NextResponse.redirect(target, 302);
  res.headers.set("Cache-Control", "no-store");
  res.cookies.set(OAUTH_STATE_COOKIE_NAME, sealed, oauthStateCookieOptions(provider, { configured }));
  return res;
}
