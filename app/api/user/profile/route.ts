// File: app/api/user/profile/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSession } from "@/app/lib/auth";
import { getVietnamDateOnly, parseDateOnly, readJsonObject } from "@/app/lib/validators";

const ALLOWED_GENDERS = ["MALE", "FEMALE", "OTHER"] as const;
type AllowedGender = (typeof ALLOWED_GENDERS)[number];

function parseBirthDate(raw: string): Date | null {
  const dt = parseDateOnly(raw);
  if (!dt) return null;
  if (dt.getUTCFullYear() < 1900) return null;
  if (dt.getTime() > getVietnamDateOnly().getTime()) return null;
  return dt;
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  if (body.skipPrompt === true) {
    try {
      await prisma.user.update({
        where: { id: session.userId },
        data: { profilePromptDismissed: true },
      });
      return NextResponse.json({ ok: true });
    } catch (err) {
      console.error("PATCH /api/user/profile skip error:", err);
      return NextResponse.json({ error: "Không thể bỏ qua lúc này." }, { status: 500 });
    }
  }

  const updateData: {
    fullName?: string;
    gender?: AllowedGender | null;
    birthDate?: Date | null;
    profilePromptDismissed: boolean;
  } = { profilePromptDismissed: true };

  if (body.fullName !== undefined) {
    const trimmedName =
      typeof body.fullName === "string"
        ? body.fullName.trim().replace(/\s+/g, " ")
        : "";
    if (!trimmedName) {
      return NextResponse.json(
        { error: "Vui lòng nhập họ và tên." },
        { status: 400 }
      );
    }
    if (trimmedName.length > 100) {
      return NextResponse.json(
        { error: "Họ và tên tối đa 100 ký tự." },
        { status: 400 }
      );
    }
    updateData.fullName = trimmedName;
  }

  if (body.gender !== undefined) {
    if (body.gender === null || body.gender === "") {
      updateData.gender = null;
    } else if (
      typeof body.gender === "string" &&
      (ALLOWED_GENDERS as readonly string[]).includes(body.gender)
    ) {
      updateData.gender = body.gender as AllowedGender;
    } else {
      return NextResponse.json({ error: "Giới tính không hợp lệ." }, { status: 400 });
    }
  }

  if (body.birthDate !== undefined) {
    const rawDate = typeof body.birthDate === "string" ? body.birthDate.trim() : "";
    if (!rawDate) {
      updateData.birthDate = null;
    } else {
      const parsed = parseBirthDate(rawDate);
      if (!parsed) {
        return NextResponse.json(
          { error: "Ngày sinh không hợp lệ hoặc nằm trong tương lai." },
          { status: 400 }
        );
      }
      updateData.birthDate = parsed;
    }
  }

  try {
    const updated = await prisma.user.update({
      where: { id: session.userId },
      data: updateData,
      select: {
        fullName: true,
        gender: true,
        birthDate: true,
        profilePromptDismissed: true,
      },
    });
    return NextResponse.json({
      ok: true,
      user: {
        ...updated,
        birthDate: updated.birthDate ? updated.birthDate.toISOString().slice(0, 10) : null,
      },
    });
  } catch (err) {
    console.error("PATCH /api/user/profile error:", err);
    return NextResponse.json({ error: "Không thể cập nhật thông tin." }, { status: 500 });
  }
}



