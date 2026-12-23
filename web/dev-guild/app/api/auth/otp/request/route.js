import { NextResponse } from "next/server";
import { requestOtpChallenge } from "../../../../../lib/accountAuth.js";
import { loginClientKey } from "../../../../../lib/auth.js";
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
  return NextResponse.json(result, { status: 200, headers });
}
