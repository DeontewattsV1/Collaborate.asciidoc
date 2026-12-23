import { NextResponse } from "next/server";
import {
  ACCOUNT_COOKIE_NAME,
  ACCOUNT_SESSION_SECONDS,
  accountCookieOptions,
  sealAccountSession,
  verifyOtpChallenge,
} from "../../../../../lib/accountAuth.js";
import { rejectBot } from "../../../../../lib/botid.js";
import { GuardError, assertSameOrigin } from "../../../../../lib/secrets/guard.js";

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
    body = (await request.json()) || {};
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const result = await verifyOtpChallenge({
    channel: String(body.channel || "").toLowerCase(),
    destination: body.destination,
    code: body.code,
    name: body.name,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status, headers: { "Cache-Control": "no-store" } });
  }

  const sealed = sealAccountSession(result.account);
  if (!sealed) {
    return NextResponse.json(
      { error: "Session signing secret is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const res = NextResponse.json(
    { ok: true, account: result.account },
    { headers: { "Cache-Control": "no-store" } },
  );
  res.cookies.set(ACCOUNT_COOKIE_NAME, sealed, accountCookieOptions(ACCOUNT_SESSION_SECONDS));
  return res;
}
