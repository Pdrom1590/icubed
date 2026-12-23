// File: app/api/auth/change-password/route.ts
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/app/lib/prisma";
import { createSession, getSession } from "@/app/lib/auth";
import { isNonEmptyString, readJsonObject, validatePassword } from "@/app/lib/validators";
import { sendPasswordChangedEmail } from "@/app/lib/mail";

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session?.userId) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const body = await readJsonObject(req);
    if (!body) {
      return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
    }

    const { currentPassword, newPassword, confirmPassword } = body;

    if (!isNonEmptyString(currentPassword, 128)) {
      return NextResponse.json({ error: "Vui lòng nhập mật khẩu hiện tại." }, { status: 400 });
    }

    const passErr = validatePassword(newPassword);
    if (passErr) {
      return NextResponse.json({ error: passErr }, { status: 400 });
    }

    if (
      confirmPassword !== undefined &&
      (typeof confirmPassword !== "string" || newPassword !== confirmPassword)
    ) {
      return NextResponse.json({ error: "Mật khẩu xác nhận không khớp." }, { status: 400 });
    }

    if (currentPassword === newPassword) {
      return NextResponse.json(
        { error: "Mật khẩu mới phải khác mật khẩu hiện tại." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, email: true, fullName: true, password: true },
    });
    if (!user) {
      return NextResponse.json({ error: "Không tìm thấy người dùng." }, { status: 404 });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return NextResponse.json({ error: "Mật khẩu hiện tại không đúng." }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(newPassword as string, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });

    await createSession(user.id, user.email);

    if (user.email) {
      try {
        await sendPasswordChangedEmail(user.email, user.fullName);
      } catch (mailErr) {
        console.error("Failed to send password changed email:", mailErr);
      }
    }

    return NextResponse.json({ message: "Đổi mật khẩu thành công." });
  } catch (err) {
    console.error("Change password error:", err);
    return NextResponse.json({ error: "Lỗi máy chủ khi đổi mật khẩu." }, { status: 500 });
  }
}



