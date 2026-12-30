import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ACCOUNT_COOKIE_NAME,
  getAuthProvidersStatus,
  readAccountSession,
} from "../../../lib/accountAuth.js";
import {
  getGroupName,
  getOwnerName,
  getOwnerToken,
  isOwnerCookie,
  readGroupPrefs,
  readInviteSession,
} from "../../../lib/auth.js";
import {
  clientIpFromRequest,
  isDemoMode,
  isLiveDemo,
  peekDemoRateLimit,
} from "../../../lib/demo.js";
import { mergeGroupPrefs } from "../../../lib/store.js";
import { DEMO_GROUP_TITLE } from "../../../lib/brand.js";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const jar = await cookies();
  const account = readAccountSession(jar.get(ACCOUNT_COOKIE_NAME)?.value || "");
  const authProviders = getAuthProvidersStatus();

  if (isDemoMode()) {
    const rl = peekDemoRateLimit(clientIpFromRequest(request), { cookieVal: jar.get("guild_demo_rl")?.value });
    return NextResponse.json(
      {
        ok: true,
        demo: true,
        liveDemo: isLiveDemo(),
        role: "demo",
        participant: account
          ? { id: account.id, name: account.name, provider: account.provider }
          : { id: "owner", name: "You" },
        account,
        authProviders,
        group: { title: process.env.GUILD_GROUP_NAME || DEMO_GROUP_TITLE, setupDone: true },
        rateLimit: { limit: rl.limit, remaining: rl.remaining, retryAfterSeconds: rl.retryAfterSeconds },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const token = getOwnerToken();
  if (!token) {
    if (account) {
      return NextResponse.json(
        {
          ok: true,
          role: "member",
          participant: { id: account.id, name: account.name, provider: account.provider },
          account,
          authProviders,
          group: { title: getGroupName(), setupDone: true },
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json({ ok: false, unconfigured: true, authProviders }, { headers: { "Cache-Control": "no-store" } });
  }
  const prefs = await mergeGroupPrefs(readGroupPrefs(jar.get("guild_group_prefs")?.value || "", token));
  if (isOwnerCookie(jar.get("guild_session")?.value || "", token)) {
    return NextResponse.json(
      {
        ok: true,
        role: "owner",
        participant: { id: "owner", name: prefs.ownerName || getOwnerName() },
        account,
        authProviders,
        group: { title: prefs.title || getGroupName(), setupDone: Boolean(prefs.setupDone) },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const invite = readInviteSession(jar.get("guild_invite")?.value || "", token);
  if (invite) {
    return NextResponse.json(
      {
        ok: true,
        role: "invite",
        participant: invite,
        account,
        authProviders,
        group: { title: prefs.title || getGroupName(), setupDone: true },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  if (account) {
    return NextResponse.json(
      {
        ok: true,
        role: "member",
        participant: { id: account.id, name: account.name, provider: account.provider },
        account,
        authProviders,
        group: { title: prefs.title || getGroupName(), setupDone: true },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json({ ok: false, authProviders }, { headers: { "Cache-Control": "no-store" } });
}
