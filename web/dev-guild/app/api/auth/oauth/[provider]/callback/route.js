import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ACCOUNT_COOKIE_NAME,
  ACCOUNT_SESSION_SECONDS,
  OAUTH_STATE_COOKIE_NAME,
  accountCookieOptions,
  exchangeOAuthCode,
  isProviderConfigured,
  oauthStateCookieOptions,
  resolvePublicOrigin,
  sanitizeReturnTo,
  sealAccountSession,
  verifyOAuthState,
} from "../../../../../../lib/accountAuth.js";

export const dynamic = "force-dynamic";

const VALID_OAUTH = new Set(["github", "apple", "google"]);

function buildRedirect(origin, returnTo, params) {
  const dest = new URL(sanitizeReturnTo(returnTo || "/"), origin);
  if (dest.origin !== new URL(origin).origin) {
    return new URL("/", origin).toString();
  }
  for (const [k, v] of Object.entries(params)) {
    if (v) dest.searchParams.set(k, v);
  }
  return dest.toString();
}

async function handleCallback(request, context, { code, state, error, appleUser = null }) {
  const params = await context.params;
  const provider = String(params?.provider || "").toLowerCase();
  const origin = resolvePublicOrigin(request);

  if (!VALID_OAUTH.has(provider)) {
    return NextResponse.json(
      { error: "Unsupported OAuth provider." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const jar = await cookies();
  const rawStateCookie = jar.get(OAUTH_STATE_COOKIE_NAME)?.value || "";
  const verified = verifyOAuthState(rawStateCookie, state, provider);

  const clearState = (res) => {
    res.headers.set("Cache-Control", "no-store");
    const cleared = oauthStateCookieOptions(provider, { configured: isProviderConfigured(provider) });
    res.cookies.set(OAUTH_STATE_COOKIE_NAME, "", { ...cleared, maxAge: 0 });
    return res;
  };

  if (error) {
    return clearState(
      NextResponse.redirect(buildRedirect(origin, verified?.returnTo || "/", { auth_error: String(error).slice(0, 80), provider }), 303),
    );
  }

  if (!verified || !code) {
    return clearState(
      NextResponse.redirect(buildRedirect(origin, "/", { auth_error: "invalid_oauth_state", provider }), 303),
    );
  }

  try {
    const profile = await exchangeOAuthCode(provider, code, { origin, appleUser });
    const sealed = sealAccountSession(profile);
    if (!sealed) {
      return clearState(
        NextResponse.redirect(buildRedirect(origin, verified.returnTo, { auth_error: "session_secret_missing", provider }), 303),
      );
    }
    const res = NextResponse.redirect(
      buildRedirect(origin, verified.returnTo, { auth: "signed_in", provider }),
      303,
    );
    clearState(res);
    res.cookies.set(ACCOUNT_COOKIE_NAME, sealed, accountCookieOptions(ACCOUNT_SESSION_SECONDS));
    return res;
  } catch {
    return clearState(
      NextResponse.redirect(buildRedirect(origin, verified.returnTo, { auth_error: "oauth_exchange_failed", provider }), 303),
    );
  }
}

export async function GET(request, context) {
  const url = new URL(request.url);
  return handleCallback(request, context, {
    code: url.searchParams.get("code") || "",
    state: url.searchParams.get("state") || "",
    error: url.searchParams.get("error") || "",
  });
}

// Apple Sign-In uses response_mode=form_post, posting code, state, and optional user JSON.
export async function POST(request, context) {
  const form = await request.formData().catch(() => null);
  let appleUser = null;
  const rawUser = form?.get("user");
  if (typeof rawUser === "string" && rawUser.trim()) {
    try {
      appleUser = JSON.parse(rawUser);
    } catch {
      appleUser = null;
    }
  }
  return handleCallback(request, context, {
    code: String(form?.get("code") || ""),
    state: String(form?.get("state") || ""),
    error: String(form?.get("error") || ""),
    appleUser,
  });
}
