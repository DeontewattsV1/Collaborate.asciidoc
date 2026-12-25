import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ACCOUNT_COOKIE_NAME,
  ACCOUNT_SESSION_SECONDS,
  OTP_CHALLENGE_COOKIE_NAME,
  OTP_TTL_MS,
  accountCookieOptions,
  sealAccountSession,
  verifyOtpChallenge,
} from "../../../../../lib/accountAuth.js";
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

  const jar = await cookies();
  const result = await verifyOtpChallenge({
    channel: String(body.channel || "").toLowerCase(),
    destination: body.destination,
    code: body.code,
    name: body.name,
    challengeCookie: jar.get(OTP_CHALLENGE_COOKIE_NAME)?.value || "",
  });

  const challengeCookie = (res) => {
    if (result.clearChallenge) {
      res.cookies.set(OTP_CHALLENGE_COOKIE_NAME, "", { ...accountCookieOptions(0), maxAge: 0 });
    } else if (result.challengeCookie) {
      res.cookies.set(
        OTP_CHALLENGE_COOKIE_NAME,
        result.challengeCookie,
        accountCookieOptions(Math.floor(OTP_TTL_MS / 1000)),
      );
    }
    return res;
  };

  if (!result.ok) {
    return challengeCookie(
      NextResponse.json({ error: result.error }, { status: result.status, headers: { "Cache-Control": "no-store" } }),
    );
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
  challengeCookie(res);
  res.cookies.set(ACCOUNT_COOKIE_NAME, sealed, accountCookieOptions(ACCOUNT_SESSION_SECONDS));
  return res;
}
