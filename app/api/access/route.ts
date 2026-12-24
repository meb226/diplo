import { NextResponse } from "next/server";

import { checkAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Lets the capture screen ask for sign-in before a photo is taken, not after. */
export async function GET() {
  return NextResponse.json(await checkAccess());
}
