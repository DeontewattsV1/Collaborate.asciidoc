import { NextResponse } from "next/server";
import {
  OTP_CHALLENGE_COOKIE_NAME,
  OTP_TTL_MS,
  accountCookieOptions,
  requestOtpChallenge,
} from "../../../../../lib/accountAuth.js";
import { loginClientKey } from "../../../../../lib/auth.js";
import { rejectBot } from "../../../../../lib/botid.js";
import { GuardError, assertSameOrigin, readJsonLimited } from "../../../../../lib/secrets/guard.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const botBlocked = await rejectBot(request);
  if (botBlocked) return botBlocked;
  try {
    assertSameOrigin(request, { cookieAuth: false });
  } catch (err) {
    if (err instanceof GuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status, headers: { "Cache-Control": "no-store" } });
    }
    throw err;
  }

  let body = {};
  try {
    body = await readJsonLimited(request, 4096);
  } catch (err) {
    if (err instanceof GuardError) {
      return NextResponse.json({ error: err.message }, { status: err.status, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json({ error: "Invalid request body." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const result = await requestOtpChallenge({
    channel: String(body.channel || "").toLowerCase(),
    destination: body.destination,
    clientKey: loginClientKey(request),
  });

  const headers = { "Cache-Control": "no-store" };
  if (result.retryAfter) headers["Retry-After"] = String(result.retryAfter);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status, headers });
  }
  const { challengeCookie, ...publicResult } = result;
  const res = NextResponse.json(publicResult, { status: 200, headers });
  if (challengeCookie) {
    res.cookies.set(OTP_CHALLENGE_COOKIE_NAME, challengeCookie, accountCookieOptions(Math.floor(OTP_TTL_MS / 1000)));
  }
  return res;
}
