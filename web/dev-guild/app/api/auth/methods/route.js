import { NextResponse } from "next/server";
import { githubAuthMethods } from "../../../../lib/githubAuth.js";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(githubAuthMethods());
}
