// File: app/lib/auth.ts
import crypto from "crypto";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/app/lib/prisma";

export const SESSION_COOKIE_NAME = "session";

function getSecret(): Uint8Array {
  const raw = process.env.JWT_SECRET?.trim();
  if (!raw) throw new Error("Thiếu JWT_SECRET trong .env");
  return new TextEncoder().encode(raw);
}

export function generateOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export type SessionPayload = {
  userId: number;
  sid: string;
};

export type SessionCheckResult =
  | { valid: true; userId: number; sid: string }
  | { valid: false; reason: "UNAUTHENTICATED" | "OTHER_DEVICE" };

export async function createSession(userId: number, email?: string): Promise<string> {
  const sid = crypto.randomUUID();

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { activeSessionId: sid },
    select: { email: true },
  });

  const token = await new SignJWT({
    userId,
    email: email ?? updatedUser.email,
    sid,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecret());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return sid;
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionStatus(): Promise<SessionCheckResult> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return { valid: false, reason: "UNAUTHENTICATED" };

  try {
    const { payload } = await jwtVerify(token, getSecret());
    const userId = Number(payload.userId);
    const sid = typeof payload.sid === "string" ? payload.sid : "";

    if (!Number.isInteger(userId) || userId <= 0 || !sid) {
      return { valid: false, reason: "UNAUTHENTICATED" };
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { activeSessionId: true },
    });

    if (!user || !user.activeSessionId) {
      return { valid: false, reason: "UNAUTHENTICATED" };
    }
    if (user.activeSessionId !== sid) {
      return { valid: false, reason: "OTHER_DEVICE" };
    }

    return { valid: true, userId, sid };
  } catch {
    return { valid: false, reason: "UNAUTHENTICATED" };
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const status = await getSessionStatus();
  if (!status.valid) return null;
  return { userId: status.userId, sid: status.sid };
}



