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
import { isPinAuthEnabled, isPinFormat, verifyPin } from "../../../lib/pinAuth.js";
import { usesPostgres } from "../../../lib/store.js";
import { OWNER_IDENTITY_ID } from "../../../lib/rooms/authz.js";
import { linkGuildSessionIdentity } from "../../../lib/rooms/sessionIdentity.js";
import { GuardError, assertSameOrigin } from "../../../lib/secrets/guard.js";
import { rejectBot } from "../../../lib/botid.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  // Vercel BotID: reject automated browser traffic before doing any work.
  const botBlocked = await rejectBot(request);
  if (botBlocked) return botBlocked;
  if (isDemoMode()) {
    return NextResponse.json({ error: "Sign-in is disabled in public demo mode." }, { status: 401 });
  }
  const token = getOwnerToken();
  // Fail closed: no session key or no PIN hash means nobody can sign in.
  if (!token || !isPinAuthEnabled()) {
    return NextResponse.json({ error: "Sign-in is not configured on this server." }, { status: 503 });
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
    return NextResponse.json({ error: "Enter your PIN." }, { status: 400 });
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
  // Malformed attempts count as failures too, and still run the full hash.
  const pin = typeof body.pin === "string" ? body.pin : "";
  const ok = verifyPin(pin) && isPinFormat(pin);
  if (!ok) {
    recordLoginFailure(client);
    const wait = loginRetryAfter(client);
    return NextResponse.json(
      { error: wait ? "Too many wrong PINs. Try again later." : "That PIN doesn't unlock Ping-Pong." },
      wait ? { status: 429, headers: { "Retry-After": String(wait) } } : { status: 401 },
    );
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
