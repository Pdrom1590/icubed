// File: app/api/auth/otp/verify/route.ts
import crypto from "crypto";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/app/lib/prisma";
import { createSession } from "@/app/lib/auth";
import { sendPasswordChangedEmail } from "@/app/lib/mail";
import { readJsonObject, validateEmail, validateOtp, validatePassword } from "@/app/lib/validators";

function otpMatches(stored: string, provided: string): boolean {
  const a = Buffer.from(stored, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const code =
    typeof body.code === "string" || typeof body.code === "number"
      ? String(body.code).trim()
      : "";
  const type = typeof body.type === "string" ? body.type.trim() : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
  const confirmPassword = body.confirmPassword;

  if (!email) {
    return NextResponse.json({ error: "Vui lòng nhập email." }, { status: 400 });
  }
  if (!validateEmail(email)) {
    return NextResponse.json({ error: "Email không đúng định dạng." }, { status: 400 });
  }

  const otpError = validateOtp(code);
  if (otpError) {
    return NextResponse.json({ error: otpError }, { status: 400 });
  }

  if (type !== "VERIFY_EMAIL" && type !== "RESET_PASSWORD") {
    return NextResponse.json({ error: "Loại OTP không hợp lệ." }, { status: 400 });
  }

  if (type === "RESET_PASSWORD") {
    const passError = validatePassword(newPassword);
    if (passError) {
      return NextResponse.json({ error: passError }, { status: 400 });
    }
    if (
      confirmPassword !== undefined &&
      (typeof confirmPassword !== "string" || newPassword !== confirmPassword)
    ) {
      return NextResponse.json({ error: "Mật khẩu xác nhận không khớp." }, { status: 400 });
    }
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, fullName: true },
    });
    if (!user) {
      return NextResponse.json({ error: "Tài khoản không tồn tại." }, { status: 404 });
    }

    const otpRecord = await prisma.otpCode.findFirst({
      where: { userId: user.id, type },
      orderBy: { createdAt: "desc" },
      select: { id: true, code: true, expiresAt: true },
    });
    if (!otpRecord || otpRecord.expiresAt < new Date() || !otpMatches(otpRecord.code, code)) {
      return NextResponse.json(
        { error: "Mã OTP không hợp lệ hoặc đã hết hạn." },
        { status: 400 }
      );
    }

    if (type === "VERIFY_EMAIL") {
      const consumed = await prisma.$transaction(async (tx) => {
        const deleted = await tx.otpCode.deleteMany({
          where: { id: otpRecord.id, code: otpRecord.code },
        });
        if (deleted.count !== 1) return false;
        await tx.otpCode.deleteMany({ where: { userId: user.id, type } });
        await tx.user.update({
          where: { id: user.id },
          data: { emailVerified: true },
        });
        return true;
      });
      if (!consumed) {
        return NextResponse.json(
          { error: "Mã OTP không hợp lệ hoặc đã hết hạn." },
          { status: 400 }
        );
      }
      return NextResponse.json({ message: "Xác thực email thành công!" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    const consumed = await prisma.$transaction(async (tx) => {
      const deleted = await tx.otpCode.deleteMany({
        where: { id: otpRecord.id, code: otpRecord.code },
      });
      if (deleted.count !== 1) return false;
      await tx.otpCode.deleteMany({ where: { userId: user.id, type } });
      await tx.user.update({
        where: { id: user.id },
        data: { password: hashedPassword },
      });
      return true;
    });

    if (!consumed) {
      return NextResponse.json(
        { error: "Mã OTP không hợp lệ hoặc đã hết hạn." },
        { status: 400 }
      );
    }

    await createSession(user.id, user.email);

    if (user.email) {
      try {
        await sendPasswordChangedEmail(user.email, user.fullName);
      } catch (mailErr) {
        console.error("Failed to send password changed email:", mailErr);
      }
    }

    return NextResponse.json({
      message: "Đặt lại mật khẩu thành công!",
      redirectTo: "/",
    });
  } catch (error) {
    console.error("POST /api/auth/otp/verify error:", error);
    return NextResponse.json({ error: "Lỗi xác thực OTP." }, { status: 500 });
  }
}



