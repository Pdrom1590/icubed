// File: app/api/semesters/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSession } from "@/app/lib/auth";
import {
  isDuplicateError,
  isForeignKeyError,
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

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 150) {
    return NextResponse.json(
      { error: "Tên học kỳ bắt buộc và tối đa 150 ký tự." },
      { status: 400 }
    );
  }

  const nameKey = normalizeKey(name);

  try {
    const existing = await prisma.semester.findUnique({
      where: { userId_nameKey: { userId: session.userId, nameKey } },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Học kỳ "${name}" đã tồn tại.` },
        { status: 409 }
      );
    }

    const agg = await prisma.semester.aggregate({
      where: { userId: session.userId },
      _max: { orderIndex: true },
    });

    const created = await prisma.semester.create({
      data: {
        userId: session.userId,
        name,
        nameKey,
        orderIndex: (agg._max.orderIndex ?? 0) + 1,
      },
      select: { id: true, name: true, orderIndex: true },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    if (isDuplicateError(err)) {
      return NextResponse.json({ error: `Học kỳ "${name}" đã tồn tại.` }, { status: 409 });
    }
    console.error("POST /api/semesters error:", err);
    return NextResponse.json({ error: "Không thể tạo học kỳ." }, { status: 500 });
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

  if (!isPositiveInt(body.semesterId)) {
    return NextResponse.json({ error: "ID học kỳ không hợp lệ." }, { status: 400 });
  }
  const semesterId = Number(body.semesterId);
  const name = typeof body.name === "string" ? body.name.trim() : "";

  if (!name || name.length > 150) {
    return NextResponse.json(
      { error: "Tên học kỳ bắt buộc và tối đa 150 ký tự." },
      { status: 400 }
    );
  }

  const nameKey = normalizeKey(name);

  try {
    const current = await prisma.semester.findFirst({
      where: { id: semesterId, userId: session.userId },
      select: { id: true },
    });
    if (!current) {
      return NextResponse.json({ error: "Không tìm thấy học kỳ." }, { status: 404 });
    }

    const dup = await prisma.semester.findFirst({
      where: {
        userId: session.userId,
        nameKey,
        NOT: { id: semesterId },
      },
      select: { id: true },
    });
    if (dup) {
      return NextResponse.json({ error: `Học kỳ "${name}" đã tồn tại.` }, { status: 409 });
    }

    const updated = await prisma.semester.update({
      where: { id: semesterId },
      data: { name, nameKey },
      select: { id: true, name: true, orderIndex: true },
    });

    return NextResponse.json(updated);
  } catch (err) {
    if (isDuplicateError(err)) {
      return NextResponse.json({ error: `Học kỳ "${name}" đã tồn tại.` }, { status: 409 });
    }
    console.error("PATCH /api/semesters error:", err);
    return NextResponse.json({ error: "Không thể cập nhật tên học kỳ." }, { status: 500 });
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

  if (!isPositiveInt(body.semesterId)) {
    return NextResponse.json({ error: "ID học kỳ không hợp lệ." }, { status: 400 });
  }
  const semesterId = Number(body.semesterId);

  try {
    const current = await prisma.semester.findFirst({
      where: { id: semesterId, userId: session.userId },
      select: { id: true },
    });
    if (!current) {
      return NextResponse.json({ error: "Không tìm thấy học kỳ." }, { status: 404 });
    }

    const subjectCount = await prisma.subject.count({
      where: { semesterId, userId: session.userId },
    });
    if (subjectCount > 0) {
      return NextResponse.json(
        { error: `Không thể xóa học kỳ vì đang có ${subjectCount} môn học.` },
        { status: 400 }
      );
    }

    await prisma.semester.delete({ where: { id: semesterId } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (isForeignKeyError(err)) {
      return NextResponse.json(
        { error: "Không thể xóa học kỳ vì đang có môn học bên trong." },
        { status: 400 }
      );
    }
    console.error("DELETE /api/semesters error:", err);
    return NextResponse.json({ error: "Không thể xóa học kỳ." }, { status: 500 });
  }
}



