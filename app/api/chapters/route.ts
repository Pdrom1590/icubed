// File: app/api/chapters/route.ts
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

  if (!isPositiveInt(body.subjectId)) {
    return NextResponse.json({ error: "ID môn học không hợp lệ." }, { status: 400 });
  }
  const subjectId = Number(body.subjectId);
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const rawGoals = Array.isArray(body.goals) ? body.goals : [];

  if (!title || title.length > 200) {
    return NextResponse.json(
      { error: "Tên chương là trường bắt buộc và tối đa 200 ký tự." },
      { status: 400 }
    );
  }

  const goals = rawGoals.map((g) => (typeof g === "string" ? g.trim() : ""));
  if (goals.length === 0) {
    return NextResponse.json({ error: "Mỗi chương phải có ít nhất 1 mục tiêu." }, { status: 400 });
  }
  if (goals.length > 50) {
    return NextResponse.json({ error: "Mỗi lần chỉ thêm tối đa 50 mục tiêu." }, { status: 400 });
  }
  if (goals.some((g) => !g || g.length > 200)) {
    return NextResponse.json(
      { error: "Tên mục tiêu không được để trống và tối đa 200 ký tự." },
      { status: 400 }
    );
  }

  const seen = new Set<string>();
  for (const g of goals) {
    const k = normalizeKey(g);
    if (seen.has(k)) {
      return NextResponse.json({ error: `Mục tiêu "${g}" bị trùng tên.` }, { status: 400 });
    }
    seen.add(k);
  }

  try {
    const subject = await prisma.subject.findFirst({
      where: { id: subjectId, userId: session.userId },
      select: { id: true },
    });
    if (!subject) {
      return NextResponse.json({ error: "Không tìm thấy môn học." }, { status: 404 });
    }

    const titleKey = normalizeKey(title);
    const dup = await prisma.chapter.findUnique({
      where: { subjectId_titleKey: { subjectId, titleKey } },
      select: { id: true },
    });
    if (dup) {
      return NextResponse.json(
        { error: `Chương "${title}" đã tồn tại trong môn học này.` },
        { status: 409 }
      );
    }

    const chapter = await prisma.$transaction(async (tx) => {
      const agg = await tx.chapter.aggregate({
        where: { subjectId },
        _max: { chapterNumber: true },
      });

      const created = await tx.chapter.create({
        data: {
          subjectId,
          chapterNumber: (agg._max.chapterNumber ?? 0) + 1,
          title,
          titleKey,
        },
        select: { id: true, title: true, chapterNumber: true },
      });

      await tx.goal.createMany({
        data: goals.map((goalTitle, idx) => ({
          subjectId,
          chapterId: created.id,
          title: goalTitle,
          titleKey: normalizeKey(goalTitle),
          sortOrder: idx + 1,
        })),
      });

      const count = await tx.chapter.count({ where: { subjectId } });
      await tx.subject.update({
        where: { id: subjectId },
        data: { totalChapters: count },
      });

      return created;
    });

    return NextResponse.json(chapter, { status: 201 });
  } catch (err) {
    if (isDuplicateError(err)) {
      return NextResponse.json({ error: `Chương "${title}" đã tồn tại.` }, { status: 409 });
    }
    console.error("POST /api/chapters error:", err);
    return NextResponse.json({ error: "Không thể thêm chương mới." }, { status: 500 });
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

  if (!isPositiveInt(body.chapterId)) {
    return NextResponse.json({ error: "ID chương không hợp lệ." }, { status: 400 });
  }
  const chapterId = Number(body.chapterId);
  const title = typeof body.title === "string" ? body.title.trim() : "";

  if (!title || title.length > 200) {
    return NextResponse.json(
      { error: "Tên chương không được để trống và tối đa 200 ký tự." },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.chapter.findFirst({
      where: { id: chapterId, subject: { userId: session.userId } },
      select: { id: true, subjectId: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy chương." }, { status: 404 });
    }

    const titleKey = normalizeKey(title);
    const dup = await prisma.chapter.findFirst({
      where: {
        subjectId: existing.subjectId,
        titleKey,
        NOT: { id: chapterId },
      },
      select: { id: true },
    });
    if (dup) {
      return NextResponse.json({ error: `Chương "${title}" đã tồn tại.` }, { status: 409 });
    }

    const updated = await prisma.chapter.update({
      where: { id: chapterId },
      data: { title, titleKey },
      select: { id: true, title: true },
    });

    return NextResponse.json(updated);
  } catch (err) {
    if (isDuplicateError(err)) {
      return NextResponse.json({ error: `Chương "${title}" đã tồn tại.` }, { status: 409 });
    }
    console.error("PATCH /api/chapters error:", err);
    return NextResponse.json({ error: "Không thể sửa tên chương." }, { status: 500 });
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

  if (!isPositiveInt(body.chapterId)) {
    return NextResponse.json({ error: "ID chương không hợp lệ." }, { status: 400 });
  }
  const chapterId = Number(body.chapterId);

  try {
    const existing = await prisma.chapter.findFirst({
      where: { id: chapterId, subject: { userId: session.userId } },
      select: { id: true, subjectId: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy chương." }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.chapter.delete({ where: { id: chapterId } });
      const count = await tx.chapter.count({ where: { subjectId: existing.subjectId } });
      const latest = await tx.studyLog.findFirst({
        where: { goal: { subjectId: existing.subjectId } },
        orderBy: { studiedAt: "desc" },
        select: { studiedAt: true },
      });
      await tx.subject.update({
        where: { id: existing.subjectId },
        data: { totalChapters: count, lastStudiedAt: latest?.studiedAt ?? null },
      });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/chapters error:", err);
    return NextResponse.json({ error: "Không thể xóa chương." }, { status: 500 });
  }
}



