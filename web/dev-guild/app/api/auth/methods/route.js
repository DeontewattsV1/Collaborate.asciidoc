import { NextResponse } from "next/server";
import { supabaseAuthMethods } from "../../../../lib/supabaseAuth.js";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(supabaseAuthMethods());
}
