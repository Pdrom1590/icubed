// File: app/api/user/theme/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSession } from "@/app/lib/auth";
import { readJsonObject, ThemeMode, validateThemeInput } from "@/app/lib/validators";

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ error: "Dữ liệu giao diện không hợp lệ." }, { status: 400 });
  }

  const rawMode = body.themeMode;
  const themeMode =
    typeof rawMode === "string" ? rawMode.trim().toUpperCase() : rawMode;

  const rawColor =
    body.themeColor !== undefined ? body.themeColor : body.accentColor;
  const themeColor =
    typeof rawColor === "string" ? rawColor.trim().toUpperCase() : rawColor;

  if (themeMode === undefined && themeColor === undefined) {
    return NextResponse.json(
      { error: "Không có dữ liệu giao diện để cập nhật." },
      { status: 400 }
    );
  }

  const errorMsg = validateThemeInput({
    ...(themeMode !== undefined ? { themeMode } : {}),
    ...(themeColor !== undefined ? { accentColor: themeColor } : {}),
  });
  if (errorMsg) {
    return NextResponse.json({ error: errorMsg }, { status: 400 });
  }

  try {
    const updated = await prisma.user.update({
      where: { id: session.userId },
      data: {
        ...(themeMode !== undefined ? { themeMode: themeMode as ThemeMode } : {}),
        ...(themeColor !== undefined ? { themeColor: themeColor as string } : {}),
      },
      select: { themeMode: true, themeColor: true },
    });

    return NextResponse.json({
      themeMode: updated.themeMode,
      themeColor: updated.themeColor,
      accentColor: updated.themeColor,
    });
  } catch (err) {
    console.error("PATCH /api/user/theme error:", err);
    return NextResponse.json({ error: "Không thể cập nhật giao diện." }, { status: 500 });
  }
}

export { PATCH as PUT };



