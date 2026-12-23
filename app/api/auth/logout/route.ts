// File: app/api/auth/logout/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { clearSessionCookie, getSession } from "@/app/lib/auth";

export async function POST() {
  const session = await getSession();
  if (session) {
    await prisma.user
      .updateMany({
        where: { id: session.userId, activeSessionId: session.sid },
        data: { activeSessionId: null },
      })
      .catch(() => {});
  }
  await clearSessionCookie();
  return NextResponse.json({ message: "Đã đăng xuất" });
}



