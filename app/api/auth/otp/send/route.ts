// File: app/api/auth/otp/send/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { generateOtp } from "@/app/lib/auth";
import { OtpEmailType, sendOtpEmail } from "@/app/lib/mail";
import { readJsonObject, validateEmail } from "@/app/lib/validators";

const RESEND_COOLDOWN_MS = 60 * 1000;
const ALLOWED_TYPES: readonly OtpEmailType[] = ["VERIFY_EMAIL", "RESET_PASSWORD"];

export async function POST(req: Request) {
  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const type = typeof body.type === "string" ? body.type.trim() : "";

  if (!email) {
    return NextResponse.json({ error: "Vui lòng nhập email." }, { status: 400 });
  }
  if (!validateEmail(email)) {
    return NextResponse.json({ error: "Email không đúng định dạng." }, { status: 400 });
  }
  if (!ALLOWED_TYPES.includes(type as OtpEmailType)) {
    return NextResponse.json({ error: "Loại OTP không hợp lệ." }, { status: 400 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, emailVerified: true },
    });
    if (!user) {
      return NextResponse.json({ error: "Không tìm thấy tài khoản với email này." }, { status: 404 });
    }
    if (type === "VERIFY_EMAIL" && user.emailVerified) {
      return NextResponse.json({ error: "Email này đã được xác thực." }, { status: 400 });
    }

    const latestOtp = await prisma.otpCode.findFirst({
      where: { userId: user.id, type },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });
    if (latestOtp) {
      const elapsedMs = Date.now() - latestOtp.createdAt.getTime();
      if (elapsedMs < RESEND_COOLDOWN_MS) {
        const retryAfter = Math.ceil((RESEND_COOLDOWN_MS - elapsedMs) / 1000);
        return NextResponse.json(
          { error: `Vui lòng đợi ${retryAfter}s trước khi gửi lại mã OTP.`, retryAfter },
          { status: 429 }
        );
      }
    }

    const code = generateOtp();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    const createdOtp = await prisma.$transaction(async (tx) => {
      await tx.otpCode.deleteMany({ where: { userId: user.id, type } });
      return tx.otpCode.create({
        data: { code, type, expiresAt, userId: user.id },
        select: { id: true },
      });
    });

    try {
      await sendOtpEmail(user.email, code, type as OtpEmailType);
    } catch (mailErr) {
      await prisma.otpCode.deleteMany({ where: { id: createdOtp.id } }).catch(() => {});
      throw mailErr;
    }

    return NextResponse.json({
      message: "Đã gửi mã 6 số về email.",
      retryAfter: 60,
    });
  } catch (error) {
    console.error("POST /api/auth/otp/send error:", error);
    return NextResponse.json({ error: "Không thể gửi mã OTP." }, { status: 500 });
  }
}



