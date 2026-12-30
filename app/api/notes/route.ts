// File: app/api/notes/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSession } from "@/app/lib/auth";
import {
  isPositiveInt,
  isValidJsonString,
  MAX_NOTE_CONTENT_LENGTH,
  readJsonObject,
} from "@/app/lib/validators";

function extractSearchText(raw: string): string {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && typeof parsed.text === "string") {
      return parsed.text;
    }
  } catch {}
  return "";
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

  if (!isPositiveInt(body.subjectId)) {
    return NextResponse.json({ error: "ID môn học không hợp lệ." }, { status: 400 });
  }
  const subjectId = Number(body.subjectId);
  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim().slice(0, 255)
      : "Ghi chú mới";

  try {
    const subject = await prisma.subject.findFirst({
      where: { id: subjectId, userId: session.userId },
      select: { id: true },
    });
    if (!subject) {
      return NextResponse.json({ error: "Không tìm thấy môn học." }, { status: 404 });
    }

    const defaultContent = JSON.stringify({
      text: "",
      blocks: [{ id: "block-init", type: "text", html: "" }],
    });

    const created = await prisma.note.create({
      data: {
        userId: session.userId,
        subjectId,
        title,
        content: defaultContent,
        searchText: "",
      },
      select: { id: true, title: true, content: true, subjectId: true },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST /api/notes error:", err);
    return NextResponse.json({ error: "Không thể tạo ghi chú." }, { status: 500 });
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

  if (!isPositiveInt(body.id)) {
    return NextResponse.json({ error: "ID ghi chú không hợp lệ." }, { status: 400 });
  }
  const id = Number(body.id);

  try {
    const existing = await prisma.note.findFirst({
      where: { id, userId: session.userId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy ghi chú." }, { status: 404 });
    }

    const data: { title?: string; content?: string; searchText?: string } = {};
    if (typeof body.title === "string") {
      data.title = (body.title.trim() || "Không có tiêu đề").slice(0, 255);
    }
    if (typeof body.content === "string") {
      if (body.content.length > MAX_NOTE_CONTENT_LENGTH) {
        return NextResponse.json(
          { error: "Nội dung ghi chú vượt quá dung lượng cho phép." },
          { status: 400 }
        );
      }
      if (!isValidJsonString(body.content)) {
        return NextResponse.json(
          { error: "Định dạng nội dung ghi chú không hợp lệ." },
          { status: 400 }
        );
      }
      data.content = body.content;
      data.searchText = extractSearchText(body.content);
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "Không có dữ liệu để cập nhật." }, { status: 400 });
    }

    const updated = await prisma.note.update({
      where: { id },
      data,
      select: { id: true, title: true, content: true, subjectId: true },
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/notes error:", err);
    return NextResponse.json({ error: "Không thể lưu ghi chú." }, { status: 500 });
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

  if (!isPositiveInt(body.id)) {
    return NextResponse.json({ error: "ID ghi chú không hợp lệ." }, { status: 400 });
  }
  const id = Number(body.id);

  try {
    const existing = await prisma.note.findFirst({
      where: { id, userId: session.userId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy ghi chú." }, { status: 404 });
    }

    await prisma.note.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/notes error:", err);
    return NextResponse.json({ error: "Không thể xóa ghi chú." }, { status: 500 });
  }
}



