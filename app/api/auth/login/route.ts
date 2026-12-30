// File: app/api/auth/login/route.ts
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/app/lib/prisma";
import { createSession } from "@/app/lib/auth";
import { readJsonObject, validateEmail } from "@/app/lib/validators";

export async function POST(req: Request) {
  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  const rawEmail =
    typeof body.email === "string"
      ? body.email.trim()
      : typeof body.identifier === "string"
        ? body.identifier.trim()
        : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!rawEmail) {
    return NextResponse.json({ error: "Vui lòng nhập email." }, { status: 400 });
  }
  if (!validateEmail(rawEmail)) {
    return NextResponse.json({ error: "Email không đúng định dạng." }, { status: 400 });
  }
  if (!password) {
    return NextResponse.json({ error: "Vui lòng nhập mật khẩu." }, { status: 400 });
  }
  if (password.length > 128) {
    return NextResponse.json(
      { error: "Mật khẩu không được vượt quá 128 ký tự." },
      { status: 400 }
    );
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: rawEmail.toLowerCase() },
      select: { id: true, email: true, password: true },
    });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return NextResponse.json(
        { error: "Email hoặc mật khẩu không đúng." },
        { status: 401 }
      );
    }

    await createSession(user.id, user.email);
    return NextResponse.json({ message: "Đăng nhập thành công" });
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json({ error: "Lỗi server khi đăng nhập." }, { status: 500 });
  }
}



