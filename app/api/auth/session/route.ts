// File: app/api/auth/session/route.ts
import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionStatus } from "@/app/lib/auth";

export async function GET() {
  const status = await getSessionStatus();

  if (!status.valid) {
    await clearSessionCookie();
    return NextResponse.json(
      { valid: false, reason: status.reason },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    { valid: true },
    { headers: { "Cache-Control": "no-store" } }
  );
}



