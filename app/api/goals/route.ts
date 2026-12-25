// File: app/api/goals/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSession } from "@/app/lib/auth";
import {
  isDuplicateError,
  isPositiveInt,
  normalizeKey,
  readJsonObject,
} from "@/app/lib/validators";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  if (!isPositiveInt(body.subjectId) || !isPositiveInt(body.chapterId)) {
    return NextResponse.json({ error: "ID môn học hoặc chương không hợp lệ." }, { status: 400 });
  }
  const subjectId = Number(body.subjectId);
  const chapterId = Number(body.chapterId);
  const rawTitles = Array.isArray(body.titles) ? body.titles : [];

  const titles = rawTitles.map((t) => (typeof t === "string" ? t.trim() : ""));
  if (titles.length === 0 || titles.some((t) => !t || t.length > 200)) {
    return NextResponse.json(
      { error: "Vui lòng nhập tên hợp lệ (tối đa 200 ký tự) cho tất cả mục tiêu." },
      { status: 400 }
    );
  }
  if (titles.length > 50) {
    return NextResponse.json({ error: "Mỗi lần chỉ thêm tối đa 50 mục tiêu." }, { status: 400 });
  }

  const batchKeys = new Set<string>();
  for (const t of titles) {
    const k = normalizeKey(t);
    if (batchKeys.has(k)) {
      return NextResponse.json({ error: `Mục tiêu "${t}" bị trùng trong danh sách.` }, { status: 400 });
    }
    batchKeys.add(k);
  }

  try {
    const chapter = await prisma.chapter.findFirst({
      where: { id: chapterId, subjectId, subject: { userId: session.userId } },
      select: {
        id: true,
        title: true,
        goals: { select: { titleKey: true, sortOrder: true } },
      },
    });
    if (!chapter) {
      return NextResponse.json({ error: "Không tìm thấy chương." }, { status: 404 });
    }

    const existingKeys = new Set(chapter.goals.map((g) => g.titleKey));
    for (const t of titles) {
      if (existingKeys.has(normalizeKey(t))) {
        return NextResponse.json(
          { error: `Mục tiêu "${t}" đã tồn tại trong "${chapter.title}".` },
          { status: 409 }
        );
      }
    }

    const maxSort = chapter.goals.reduce((m, g) => Math.max(m, g.sortOrder), 0);

    await prisma.$transaction(async (tx) => {
      await tx.goal.createMany({
        data: titles.map((t, idx) => ({
          subjectId,
          chapterId,
          title: t,
          titleKey: normalizeKey(t),
          sortOrder: maxSort + idx + 1,
        })),
      });

      await tx.chapter.update({
        where: { id: chapterId },
        data: { isCompleted: false, completedAt: null },
      });
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    if (isDuplicateError(err)) {
      return NextResponse.json({ error: "Mục tiêu bị trùng tên trong chương." }, { status: 409 });
    }
    console.error("POST /api/goals error:", err);
    return NextResponse.json({ error: "Không thể thêm mục tiêu." }, { status: 500 });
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

  if (!isPositiveInt(body.goalId)) {
    return NextResponse.json({ error: "ID mục tiêu không hợp lệ." }, { status: 400 });
  }
  const goalId = Number(body.goalId);

  try {
    const goal = await prisma.goal.findFirst({
      where: { id: goalId, chapter: { subject: { userId: session.userId } } },
      select: { id: true, chapterId: true },
    });
    if (!goal) {
      return NextResponse.json({ error: "Không tìm thấy mục tiêu." }, { status: 404 });
    }

    const updateData: {
      title?: string;
      titleKey?: string;
      isCompleted?: boolean;
      completedAt?: Date | null;
    } = {};

    if (body.title !== undefined) {
      const title = typeof body.title === "string" ? body.title.trim() : "";
      if (!title || title.length > 200) {
        return NextResponse.json(
          { error: "Tên mục tiêu không được để trống và tối đa 200 ký tự." },
          { status: 400 }
        );
      }
      const titleKey = normalizeKey(title);
      const dup = await prisma.goal.findFirst({
        where: { chapterId: goal.chapterId, titleKey, NOT: { id: goalId } },
        select: { id: true },
      });
      if (dup) {
        return NextResponse.json(
          { error: `Mục tiêu "${title}" đã tồn tại trong chương này.` },
          { status: 409 }
        );
      }
      updateData.title = title;
      updateData.titleKey = titleKey;
    }

    if (typeof body.isCompleted === "boolean") {
      updateData.isCompleted = body.isCompleted;
      updateData.completedAt = body.isCompleted ? new Date() : null;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: "Không có dữ liệu để cập nhật." }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      if (body.isCompleted === true) {
        const logCount = await tx.studyLog.count({ where: { goalId } });
        if (logCount === 0) {
          return { missingLog: true as const };
        }
      }

      const res = await tx.goal.update({
        where: { id: goalId },
        data: updateData,
        select: { id: true, title: true, isCompleted: true },
      });

      if (typeof body.isCompleted === "boolean") {
        const remaining = await tx.goal.count({
          where: { chapterId: goal.chapterId, isCompleted: false },
        });
        const allDone = remaining === 0;
        await tx.chapter.update({
          where: { id: goal.chapterId },
          data: {
            isCompleted: allDone,
            completedAt: allDone ? new Date() : null,
          },
        });
      }

      return { missingLog: false as const, goal: res };
    });

    if (result.missingLog) {
      return NextResponse.json(
        { error: "Cần ít nhất 1 nhật ký học tập trước khi đánh dấu hoàn thành." },
        { status: 400 }
      );
    }

    return NextResponse.json(result.goal);
  } catch (err) {
    if (isDuplicateError(err)) {
      return NextResponse.json({ error: "Mục tiêu bị trùng tên trong chương." }, { status: 409 });
    }
    console.error("PATCH /api/goals error:", err);
    return NextResponse.json({ error: "Không thể cập nhật mục tiêu." }, { status: 500 });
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

  if (!isPositiveInt(body.goalId)) {
    return NextResponse.json({ error: "ID mục tiêu không hợp lệ." }, { status: 400 });
  }
  const goalId = Number(body.goalId);

  try {
    const goal = await prisma.goal.findFirst({
      where: { id: goalId, chapter: { subject: { userId: session.userId } } },
      select: { id: true, chapterId: true, subjectId: true },
    });
    if (!goal) {
      return NextResponse.json({ error: "Không tìm thấy mục tiêu." }, { status: 404 });
    }

    const deleted = await prisma.$transaction(async (tx) => {
      const totalInChapter = await tx.goal.count({
        where: { chapterId: goal.chapterId },
      });
      if (totalInChapter <= 1) {
        return false;
      }

      await tx.goal.delete({ where: { id: goalId } });
      const remainingUncompleted = await tx.goal.count({
        where: { chapterId: goal.chapterId, isCompleted: false },
      });
      await tx.chapter.update({
        where: { id: goal.chapterId },
        data: {
          isCompleted: remainingUncompleted === 0,
          completedAt: remainingUncompleted === 0 ? new Date() : null,
        },
      });

      const latest = await tx.studyLog.findFirst({
        where: { goal: { subjectId: goal.subjectId } },
        orderBy: { studiedAt: "desc" },
        select: { studiedAt: true },
      });
      await tx.subject.update({
        where: { id: goal.subjectId },
        data: { lastStudiedAt: latest?.studiedAt ?? null },
      });

      return true;
    });

    if (!deleted) {
      return NextResponse.json(
        { error: "Mỗi chương bắt buộc phải có ít nhất 1 mục tiêu." },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/goals error:", err);
    return NextResponse.json({ error: "Không thể xóa mục tiêu." }, { status: 500 });
  }
}



