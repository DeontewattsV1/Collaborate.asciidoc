import { NextResponse } from "next/server";
import { pinAuthMethods } from "../../../../lib/pinAuth.js";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(pinAuthMethods());
}
