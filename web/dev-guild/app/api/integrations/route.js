import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { accountCookieOptions } from "../../../lib/accountAuth.js";
import { rejectBot } from "../../../lib/botid.js";
import {
  INTEGRATIONS_COOKIE_NAME,
  MAX_CONNECTED_INTEGRATIONS,
  getIntegrationById,
  parseConnectedCookie,
  queryIntegrations,
  serializeConnectedCookie,
} from "../../../lib/integrations.js";
import { GuardError, assertSameOrigin } from "../../../lib/secrets/guard.js";

export const dynamic = "force-dynamic";

const COOKIE_MAX_AGE = 30 * 24 * 3600;

export async function GET(request) {
  const url = new URL(request.url);
  const jar = await cookies();
  const connectedIds = parseConnectedCookie(jar.get(INTEGRATIONS_COOKIE_NAME)?.value || "");

  const result = queryIntegrations({
    q: url.searchParams.get("q") || "",
    category: url.searchParams.get("category") || "All",
    filter: url.searchParams.get("filter") || "most-useful",
    connectedIds,
    page: url.searchParams.get("page") || "1",
    limit: url.searchParams.get("limit") || "48",
  });

  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}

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

  const item = getIntegrationById(body.id);
  if (!item) {
    return NextResponse.json({ error: "Integration not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const jar = await cookies();
  const current = new Set(parseConnectedCookie(jar.get(INTEGRATIONS_COOKIE_NAME)?.value || ""));
  const action = String(body.action || "toggle").toLowerCase();

  let connected;
  if (action === "connect") {
    if (!current.has(item.id) && current.size >= MAX_CONNECTED_INTEGRATIONS) {
      return NextResponse.json(
        { error: `You can connect up to ${MAX_CONNECTED_INTEGRATIONS} integrations at once.` },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }
    current.add(item.id);
    connected = true;
  } else if (action === "disconnect") {
    current.delete(item.id);
    connected = false;
  } else {
    if (current.has(item.id)) {
      current.delete(item.id);
      connected = false;
    } else {
      if (current.size >= MAX_CONNECTED_INTEGRATIONS) {
        return NextResponse.json(
          { error: `You can connect up to ${MAX_CONNECTED_INTEGRATIONS} integrations at once.` },
          { status: 400, headers: { "Cache-Control": "no-store" } },
        );
      }
      current.add(item.id);
      connected = true;
    }
  }

  const connectedIds = Array.from(current);
  const res = NextResponse.json(
    {
      ok: true,
      id: item.id,
      connected,
      verified: false,
      connectionState: connected ? "saved_unverified" : "not_connected",
      connectedIds,
      connectedCount: connectedIds.length,
      savedCount: connectedIds.length,
      verifiedCount: 0,
      verificationNotice: "Selections are saved as bookmarks only — live provider OAuth and authorization are not verified yet.",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
  res.cookies.set(
    INTEGRATIONS_COOKIE_NAME,
    serializeConnectedCookie(connectedIds),
    accountCookieOptions(COOKIE_MAX_AGE),
  );
  return res;
}
