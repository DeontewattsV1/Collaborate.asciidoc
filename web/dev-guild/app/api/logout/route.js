import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ACCOUNT_COOKIE_NAME, OAUTH_STATE_COOKIE_NAME, OTP_CHALLENGE_COOKIE_NAME, revokeAccountSession } from "../../../lib/accountAuth.js";
import { getOwnerToken, readInviteSessionIds, readOwnerSession, revokeAllSessions, revokeSession } from "../../../lib/auth.js";
import { GuardError, assertSameOrigin } from "../../../lib/secrets/guard.js";
import { rejectBot } from "../../../lib/botid.js";

export const dynamic = "force-dynamic";

// POST /api/logout revokes this browser's session on the server.
// POST /api/logout {"everywhere": true} (owner only) revokes every owner and
// invite session issued so far. Changing GUILD_SESSION_EPOCH does the same
// and also rotates the invite code.
export async function POST(request) {
  // Vercel BotID: reject automated browser traffic before doing any work.
  const botBlocked = await rejectBot(request);
  if (botBlocked) return botBlocked;
  const token = getOwnerToken();
  const jar = await cookies();
  let body = {};
  try {
    body = (await request.json()) || {};
  } catch {
    body = {};
  }
  let everywhere = false;
  const accountRaw = jar.get(ACCOUNT_COOKIE_NAME)?.value || "";
  if (accountRaw) revokeAccountSession(accountRaw);

  if (token) {
    const owner = readOwnerSession(jar.get("guild_session")?.value || "", token);
    if (owner) {
      revokeSession(owner.sid, owner.exp);
      if (body.everywhere === true) {
        try {
          assertSameOrigin(request);
        } catch (err) {
          if (err instanceof GuardError) return NextResponse.json({ error: err.message }, { status: err.status });
          throw err;
        }
        revokeAllSessions();
        everywhere = true;
      }
    }
    const invite = readInviteSessionIds(jar.get("guild_invite")?.value || "", token);
    if (invite) revokeSession(invite.sid, invite.exp);
  }
  const res = NextResponse.json({ ok: true, everywhere }, { headers: { "Cache-Control": "no-store" } });
  res.cookies.set("guild_session", "", { httpOnly: true, path: "/", maxAge: 0 });
  res.cookies.set("guild_invite", "", { httpOnly: true, path: "/", maxAge: 0 });
  res.cookies.set(ACCOUNT_COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
  res.cookies.set(OAUTH_STATE_COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
  res.cookies.set(OTP_CHALLENGE_COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
