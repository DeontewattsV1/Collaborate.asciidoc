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
} from "../../../lib/auth.js";
import { isDemoMode } from "../../../lib/demo.js";
import { roomDb } from "../../../lib/rooms/http.js";
import { signInWithPassword } from "../../../lib/supabaseAuth.js";
import { usesPostgres } from "../../../lib/store.js";
import { OWNER_IDENTITY_ID } from "../../../lib/rooms/authz.js";
import { linkGuildSessionIdentity } from "../../../lib/rooms/sessionIdentity.js";
import { GuardError, assertSameOrigin } from "../../../lib/secrets/guard.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  if (isDemoMode()) {
    return NextResponse.json({ error: "Sign-in is disabled in public demo mode." }, { status: 401 });
  }
  const token = getOwnerToken();
  if (!token) {
    return NextResponse.json({ error: "The server has no session key yet." }, { status: 503 });
  }
  try {
    // Refuse cross-site sign-in posts (login CSRF); scripts without an Origin still work.
    assertSameOrigin(request, { cookieAuth: false });
  } catch (err) {
    if (err instanceof GuardError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
  const client = loginClientKey(request);
  let body = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
  }
  // Check the throttle only after the body is read and right before the
  // comparison, with no await in between, so concurrent requests holding
  // their bodies open can not all slip past it.
  const retryAfter = loginRetryAfter(client);
  if (retryAfter) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Try again later." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }
  const result = await signInWithPassword({ email: body.email, password: body.password });
  if (!result.ok) {
    if (result.error === "disabled") {
      return NextResponse.json({ error: "Sign-in is not configured on this server." }, { status: 503 });
    }
    if (result.error === "failed") {
      return NextResponse.json({ error: "Sign-in is unavailable right now. Try again." }, { status: 503 });
    }
    recordLoginFailure(client);
    return NextResponse.json({ error: "That email and password don't open the guild." }, { status: 401 });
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
    return NextResponse.json({ error: "Could not link the owner identity." }, { status: 503 });
  }
  const res = NextResponse.json({ ok: true, role: "owner" });
  res.cookies.set("guild_session", sealOwner(token), cookieOptions(OWNER_SESSION_SECONDS));
  return res;
}
