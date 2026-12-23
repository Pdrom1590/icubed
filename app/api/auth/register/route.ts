// File: app/api/auth/register/route.ts
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/app/lib/prisma";
import { createSession } from "@/app/lib/auth";
import {
  isDuplicateError,
  readJsonObject,
  validateEmail,
  validatePassword,
} from "@/app/lib/validators";

export async function POST(req: Request) {
  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json(
      { error: "Dữ liệu gửi lên không hợp lệ." },
      { status: 400 }
    );
  }

  const rawName = body.fullName ?? body.name;
  const fullName =
    typeof rawName === "string" ? rawName.trim().replace(/\s+/g, " ") : "";
  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const confirmPassword = body.confirmPassword;

  if (!fullName) {
    return NextResponse.json(
      { error: "Vui lòng nhập họ và tên." },
      { status: 400 }
    );
  }
  if (fullName.length > 100) {
    return NextResponse.json(
      { error: "Họ và tên tối đa 100 ký tự." },
      { status: 400 }
    );
  }
  if (!validateEmail(email)) {
    return NextResponse.json(
      { error: "Email không đúng định dạng." },
      { status: 400 }
    );
  }

  const passwordError = validatePassword(password);
  if (passwordError) {
    return NextResponse.json({ error: passwordError }, { status: 400 });
  }

  if (
    confirmPassword !== undefined &&
    (typeof confirmPassword !== "string" || password !== confirmPassword)
  ) {
    return NextResponse.json(
      { error: "Mật khẩu xác nhận không khớp." },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Email này đã được đăng ký." },
        { status: 409 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        fullName,
        profilePromptDismissed: false,
      },
      select: { id: true, email: true },
    });

    await createSession(user.id, user.email);
    return NextResponse.json({ message: "Đăng ký thành công" }, { status: 201 });
  } catch (error) {
    if (isDuplicateError(error)) {
      return NextResponse.json(
        { error: "Email này đã được đăng ký." },
        { status: 409 }
      );
    }
    console.error("POST /api/auth/register error:", error);
    return NextResponse.json(
      { error: "Lỗi server khi đăng ký." },
      { status: 500 }
    );
  }
}



