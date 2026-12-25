// File: app/api/logs/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSession } from "@/app/lib/auth";
import {
  ALLOWED_LOG_EXTENSIONS,
  getVietnamDateOnly,
  isPositiveInt,
  MAX_UPLOAD_BYTES,
  readJsonObject,
} from "@/app/lib/validators";

const EXTENSION_MIME_MAP: Record<string, string[]> = {
  ".pdf": ["application/pdf"],
  ".doc": [
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
    "",
  ],
  ".xls": [
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/octet-stream",
    "",
  ],
  ".jpg": ["image/jpeg", "image/jpg"],
  ".png": ["image/png"],
};

function getFileExtension(fileName: string): string {
  const dotIdx = fileName.lastIndexOf(".");
  if (dotIdx < 0) return "";
  return fileName.slice(dotIdx).toLowerCase();
}

function validateAttachment(
  fileName: string | null,
  fileUrl: string | null
):
  | { ok: true; fileMimeType: string | null; fileSizeBytes: number | null }
  | { ok: false; error: string } {
  if (!fileName && !fileUrl) {
    return { ok: true, fileMimeType: null, fileSizeBytes: null };
  }
  if (!fileName || !fileUrl) {
    return { ok: false, error: "Thông tin file đính kèm không đầy đủ." };
  }
  if (fileName.length > 255) {
    return { ok: false, error: "Tên file đính kèm tối đa 255 ký tự." };
  }

  const ext = getFileExtension(fileName);
  if (!(ALLOWED_LOG_EXTENSIONS as readonly string[]).includes(ext)) {
    return {
      ok: false,
      error: `Định dạng file không hợp lệ. Chỉ chấp nhận: ${ALLOWED_LOG_EXTENSIONS.join(", ")}`,
    };
  }

  const match = fileUrl.match(/^data:([a-zA-Z0-9.+/-]*);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    return { ok: false, error: "Nội dung file đính kèm không hợp lệ." };
  }

  const rawMime = match[1].toLowerCase().slice(0, 120);
  const allowedMimes = EXTENSION_MIME_MAP[ext] || [];
  if (!allowedMimes.includes(rawMime)) {
    return { ok: false, error: "Loại file không khớp với phần mở rộng." };
  }

  const b64 = match[2].replace(/\s+/g, "");
  const padding = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  const fileSizeBytes = Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
  if (fileSizeBytes > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "File đính kèm vượt quá giới hạn 5MB." };
  }

  return {
    ok: true,
    fileMimeType: rawMime || "application/octet-stream",
    fileSizeBytes,
  };
}

function parseLogDuration(body: Record<string, unknown>) {
  const sessionMode: "MANUAL" | "TIMER" =
    body.sessionMode === "TIMER" ? "TIMER" : "MANUAL";

  if (sessionMode === "TIMER") {
    const durationSeconds = Number(body.durationSeconds);
    if (
      typeof body.durationSeconds === "boolean" ||
      !Number.isInteger(durationSeconds) ||
      durationSeconds < 1 ||
      durationSeconds > 86400
    ) {
      return {
        ok: false as const,
        error: "Thời gian học thực tế (giây) không hợp lệ (1–86400).",
      };
    }

    let plannedDurationMinutes: number | null = null;
    if (
      body.plannedDurationMinutes !== null &&
      body.plannedDurationMinutes !== undefined &&
      body.plannedDurationMinutes !== ""
    ) {
      const planned = Number(body.plannedDurationMinutes);
      if (
        typeof body.plannedDurationMinutes === "boolean" ||
        !Number.isInteger(planned) ||
        planned < 1 ||
        planned > 1440
      ) {
        return {
          ok: false as const,
          error: "Mốc thời gian đặt trước không hợp lệ (1–1440 phút).",
        };
      }
      plannedDurationMinutes = planned;
    }

    return {
      ok: true as const,
      sessionMode,
      durationSeconds,
      plannedDurationMinutes,
      durationMinutes: Math.max(1, Math.round(durationSeconds / 60)),
    };
  }

  if (!isPositiveInt(body.durationMinutes)) {
    return {
      ok: false as const,
      error: "Thời lượng học (phút) phải là số nguyên dương.",
    };
  }
  const durationMinutes = Number(body.durationMinutes);
  if (durationMinutes > 1440) {
    return {
      ok: false as const,
      error: "Thời lượng học (phút) không được vượt quá 1440 phút (24 giờ).",
    };
  }

  return {
    ok: true as const,
    sessionMode: "MANUAL" as const,
    durationSeconds: null,
    plannedDurationMinutes: null,
    durationMinutes,
  };
}

function parseLogFields(body: Record<string, unknown>) {
  const lessonContent =
    typeof body.lessonContent === "string" ? body.lessonContent.trim() : "";
  const comprehensionLevel = Number(body.comprehensionLevel);
  const rawReason = body.mistakeReason;
  const mistakeReason =
    rawReason === null ||
    rawReason === undefined ||
    rawReason === "" ||
    rawReason === 0 ||
    rawReason === "0"
      ? null
      : Number(rawReason);
  const note =
    typeof body.note === "string" && body.note.trim() ? body.note.trim() : null;
  const fileName =
    typeof body.fileName === "string" && body.fileName.trim()
      ? body.fileName.trim()
      : null;
  const fileUrl =
    typeof body.fileUrl === "string" && body.fileUrl.trim() ? body.fileUrl.trim() : null;

  if (!lessonContent || lessonContent.length > 2000) {
    return { ok: false as const, error: "Nội dung bài học bắt buộc và tối đa 2000 ký tự." };
  }
  if (
    typeof body.comprehensionLevel === "boolean" ||
    !Number.isInteger(comprehensionLevel) ||
    comprehensionLevel < 1 ||
    comprehensionLevel > 4
  ) {
    return { ok: false as const, error: "Mức hiểu phải từ 1 đến 4." };
  }
  if (
    mistakeReason !== null &&
    (typeof rawReason === "boolean" ||
      !Number.isInteger(mistakeReason) ||
      mistakeReason < 1 ||
      mistakeReason > 5)
  ) {
    return { ok: false as const, error: "Nguyên nhân lỗi phải từ 1 đến 5." };
  }
  if (note && note.length > 5000) {
    return { ok: false as const, error: "Ghi chú thêm tối đa 5000 ký tự." };
  }

  const duration = parseLogDuration(body);
  if (!duration.ok) return { ok: false as const, error: duration.error };

  const attachment = validateAttachment(fileName, fileUrl);
  if (!attachment.ok) return { ok: false as const, error: attachment.error };

  return {
    ok: true as const,
    lessonContent,
    comprehensionLevel,
    mistakeReason,
    note,
    fileName,
    fileUrl,
    fileMimeType: attachment.fileMimeType,
    fileSizeBytes: attachment.fileSizeBytes,
    duration,
  };
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  if (!isPositiveInt(body.goalId)) {
    return NextResponse.json({ error: "Vui lòng chọn mục tiêu hợp lệ." }, { status: 400 });
  }
  const goalId = Number(body.goalId);

  const parsed = parseLogFields(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const goal = await prisma.goal.findFirst({
      where: { id: goalId, chapter: { subject: { userId: session.userId } } },
      select: { id: true, subjectId: true },
    });
    if (!goal) {
      return NextResponse.json({ error: "Không tìm thấy mục tiêu." }, { status: 404 });
    }

    const now = new Date();
    const todayVn = getVietnamDateOnly(now);

    const created = await prisma.$transaction(async (tx) => {
      const log = await tx.studyLog.create({
        data: {
          goalId: goal.id,
          sessionMode: parsed.duration.sessionMode,
          plannedDurationMinutes: parsed.duration.plannedDurationMinutes,
          durationMinutes: parsed.duration.durationMinutes,
          durationSeconds: parsed.duration.durationSeconds,
          lessonContent: parsed.lessonContent,
          comprehensionLevel: parsed.comprehensionLevel,
          mistakeReason: parsed.mistakeReason,
          note: parsed.note,
          fileName: parsed.fileName,
          fileUrl: parsed.fileUrl,
          fileMimeType: parsed.fileMimeType,
          fileSizeBytes: parsed.fileSizeBytes,
          studiedAt: now,
        },
        select: { id: true },
      });

      await tx.subject.update({
        where: { id: goal.subjectId },
        data: { lastStudiedAt: now },
      });

      const user = await tx.user.findUnique({
        where: { id: session.userId },
        select: { currentStreak: true, lastStudyDate: true },
      });

      if (user) {
        let nextStreak = 1;
        if (user.lastStudyDate) {
          const lastYmd = user.lastStudyDate.toISOString().slice(0, 10);
          const lastDate = new Date(`${lastYmd}T00:00:00.000Z`);
          const diffDays = Math.round(
            (todayVn.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24)
          );
          if (diffDays === 0) {
            nextStreak = Math.max(1, user.currentStreak);
          } else if (diffDays === 1) {
            nextStreak = user.currentStreak + 1;
          } else {
            nextStreak = 1;
          }
        }

        await tx.user.update({
          where: { id: session.userId },
          data: { currentStreak: nextStreak, lastStudyDate: todayVn },
        });
      }

      return log;
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST /api/logs error:", err);
    return NextResponse.json({ error: "Không thể lưu nhật ký học tập." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  if (!isPositiveInt(body.logId) || !isPositiveInt(body.goalId)) {
    return NextResponse.json({ error: "ID nhật ký hoặc mục tiêu không hợp lệ." }, { status: 400 });
  }
  const logId = Number(body.logId);
  const goalId = Number(body.goalId);

  const parsed = parseLogFields(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const existing = await prisma.studyLog.findFirst({
      where: { id: logId, goal: { chapter: { subject: { userId: session.userId } } } },
      include: { goal: { select: { id: true, subjectId: true, chapterId: true, isCompleted: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy nhật ký." }, { status: 404 });
    }

    const targetGoal = await prisma.goal.findFirst({
      where: { id: goalId, chapter: { subject: { userId: session.userId } } },
      select: { id: true, subjectId: true },
    });
    if (!targetGoal) {
      return NextResponse.json({ error: "Không tìm thấy mục tiêu đích." }, { status: 404 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const log = await tx.studyLog.update({
        where: { id: logId },
        data: {
          goalId: targetGoal.id,
          sessionMode: parsed.duration.sessionMode,
          plannedDurationMinutes: parsed.duration.plannedDurationMinutes,
          durationMinutes: parsed.duration.durationMinutes,
          durationSeconds: parsed.duration.durationSeconds,
          lessonContent: parsed.lessonContent,
          comprehensionLevel: parsed.comprehensionLevel,
          mistakeReason: parsed.mistakeReason,
          note: parsed.note,
          fileName: parsed.fileName,
          fileUrl: parsed.fileUrl,
          fileMimeType: parsed.fileMimeType,
          fileSizeBytes: parsed.fileSizeBytes,
        },
        select: { id: true },
      });

      if (existing.goalId !== targetGoal.id) {
        const oldCount = await tx.studyLog.count({ where: { goalId: existing.goalId } });
        if (oldCount === 0 && existing.goal.isCompleted) {
          await tx.goal.update({
            where: { id: existing.goalId },
            data: { isCompleted: false, completedAt: null },
          });
          await tx.chapter.update({
            where: { id: existing.goal.chapterId },
            data: { isCompleted: false, completedAt: null },
          });
        }

        const affectedSubjects = new Set([existing.goal.subjectId, targetGoal.subjectId]);
        for (const subId of affectedSubjects) {
          const latest = await tx.studyLog.findFirst({
            where: { goal: { subjectId: subId } },
            orderBy: { studiedAt: "desc" },
            select: { studiedAt: true },
          });
          await tx.subject.update({
            where: { id: subId },
            data: { lastStudiedAt: latest?.studiedAt ?? null },
          });
        }
      }

      return log;
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/logs error:", err);
    return NextResponse.json({ error: "Không thể cập nhật nhật ký học tập." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  if (!isPositiveInt(body.logId)) {
    return NextResponse.json({ error: "ID nhật ký không hợp lệ." }, { status: 400 });
  }
  const logId = Number(body.logId);

  try {
    const existing = await prisma.studyLog.findFirst({
      where: { id: logId, goal: { chapter: { subject: { userId: session.userId } } } },
      include: { goal: { select: { id: true, subjectId: true, chapterId: true, isCompleted: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy nhật ký." }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.studyLog.delete({ where: { id: logId } });

      const remaining = await tx.studyLog.count({ where: { goalId: existing.goalId } });
      if (remaining === 0 && existing.goal.isCompleted) {
        await tx.goal.update({
          where: { id: existing.goalId },
          data: { isCompleted: false, completedAt: null },
        });
        await tx.chapter.update({
          where: { id: existing.goal.chapterId },
          data: { isCompleted: false, completedAt: null },
        });
      }

      const latest = await tx.studyLog.findFirst({
        where: { goal: { subjectId: existing.goal.subjectId } },
        orderBy: { studiedAt: "desc" },
        select: { studiedAt: true },
      });
      await tx.subject.update({
        where: { id: existing.goal.subjectId },
        data: { lastStudiedAt: latest?.studiedAt ?? null },
      });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/logs error:", err);
    return NextResponse.json({ error: "Không thể xóa nhật ký học tập." }, { status: 500 });
  }
}



