import { checkBotId } from "botid/server";

export const BOT_DENIED_ERROR = "Bot detected. Access denied.";

// BotID verification only works on Vercel, where the platform routes the
// challenge scripts and supplies the OIDC token checkBotId() needs. The same
// Next.js app also runs as a standalone server in the Fly image, where there
// is no BotID service, so the guard only enforces when Vercel sets VERCEL=1.
// Local `next dev` is covered too: botid/server returns isBot: false outside
// production unless developmentOptions.bypass is set.
export function botIdEnforced(env = process.env) {
  return env.VERCEL === "1";
}

function hasBearer(request) {
  const header = request?.headers?.get?.("authorization") || "";
  return /^Bearer\s+\S+/i.test(header);
}

/**
 * Returns a 403 Response when Vercel BotID classifies the request as a bot,
 * otherwise null so the route continues. Call it first in a protected handler:
 *
 *   const blocked = await rejectBot(request);
 *   if (blocked) return blocked;
 *
 * Options:
 * - allowBearer: skip the check when the request carries an
 *   `Authorization: Bearer ...` header. Used on routes that documented
 *   owner-token scripts call with curl. A bearer request still has to pass
 *   the route's own auth check, and the browser UI never sends this header.
 * - check: override for tests.
 */
export async function rejectBot(request, { allowBearer = false, check = checkBotId, env = process.env } = {}) {
  if (!botIdEnforced(env)) return null;
  if (allowBearer && hasBearer(request)) return null;
  const verification = await check();
  if (verification?.isBot) {
    return Response.json({ error: BOT_DENIED_ERROR }, { status: 403 });
  }
  return null;
}
