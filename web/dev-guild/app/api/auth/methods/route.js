import { NextResponse } from "next/server";
import { getAuthProvidersStatus } from "../../../../lib/accountAuth.js";
import { isDemoMode } from "../../../../lib/demo.js";
import { pinAuthMethods } from "../../../../lib/pinAuth.js";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      ...pinAuthMethods(),
      demoMode: isDemoMode(),
      providers: getAuthProvidersStatus(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
