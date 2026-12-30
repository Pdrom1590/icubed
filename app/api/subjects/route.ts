// File: app/api/subjects/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { getSession } from "@/app/lib/auth";
import {
  isDuplicateError,
  isPositiveInt,
  normalizeKey,
  parseDateOnly,
  readJsonObject,
  TIME_REGEX,
  VALID_DAYS,
} from "@/app/lib/validators";

type WeightParseResult =
  | { ok: true; value: number | null }
  | { ok: false; error: string };

type ScheduleItem = {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

type ScheduleParseResult =
  | { ok: true; items: ScheduleItem[] }
  | { ok: false; error: string };

type SubjectUpdateData = {
  semesterId?: number;
  name?: string;
  nameKey?: string;
  credits?: number;
  teacherName?: string | null;
  startDate?: Date;
  endDate?: Date;
  originalEndDate?: Date;
  endDateUpdatedAt?: Date;
  processWeight?: number | null;
  practiceWeight?: number | null;
  midtermWeight?: number | null;
  finalWeight?: number | null;
};

const VALID_DAY_SET = new Set<number>(VALID_DAYS);

function parseBoundedInt(raw: unknown, min: number, max: number): number | null {
  if (typeof raw === "boolean" || raw === null || raw === undefined) return null;
  if (typeof raw === "string" && !raw.trim()) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) return null;
  return n;
}

function parseWeightField(raw: unknown): WeightParseResult {
  if (raw === null || raw === undefined) {
    return { ok: true, value: null };
  }
  if (typeof raw === "boolean") {
    return { ok: false, error: "Mỗi tỷ lệ điểm phải nằm trong khoảng 0% đến 100%." };
  }
  if (typeof raw === "string" && !raw.trim()) {
    return { ok: true, value: null };
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 100) {
    return { ok: false, error: "Mỗi tỷ lệ điểm phải nằm trong khoảng 0% đến 100%." };
  }
  return { ok: true, value: n };
}

function parseSchedules(raw: unknown): ScheduleParseResult {
  if (!Array.isArray(raw)) {
    return { ok: false, error: "Danh sách lịch học không hợp lệ." };
  }
  const seen = new Set<string>();
  const items: ScheduleItem[] = [];

  for (const s of raw) {
    if (typeof s !== "object" || s === null) {
      return { ok: false, error: "Dữ liệu một buổi học không hợp lệ." };
    }
    const entry = s as Record<string, unknown>;
    const dayOfWeek = parseBoundedInt(entry.dayOfWeek, 2, 8);
    const startTime = typeof entry.startTime === "string" ? entry.startTime.trim() : "";
    const endTime = typeof entry.endTime === "string" ? entry.endTime.trim() : "";

    if (dayOfWeek === null || !VALID_DAY_SET.has(dayOfWeek)) {
      return { ok: false, error: "Thứ học không hợp lệ (chỉ chấp nhận T2=2 đến CN=8)." };
    }
    if (!TIME_REGEX.test(startTime) || !TIME_REGEX.test(endTime)) {
      return { ok: false, error: "Định dạng giờ học phải là HH:mm." };
    }
    if (startTime >= endTime) {
      return { ok: false, error: "Giờ bắt đầu phải nhỏ hơn giờ kết thúc." };
    }
    const key = `${dayOfWeek}-${startTime}-${endTime}`;
    if (seen.has(key)) {
      return { ok: false, error: "Lịch học bị trùng lặp khung giờ." };
    }
    seen.add(key);
    items.push({ dayOfWeek, startTime, endTime });
  }
  return { ok: true, items };
}

function validateWeightSum(weights: (number | null)[]): string | null {
  if (!weights.some((w) => w !== null)) return null;
  const sum = weights.reduce<number>((acc, w) => acc + (w ?? 0), 0);
  if (Math.abs(sum - 100) > 0.001) {
    const rounded = Math.round(sum * 100) / 100;
    return `Tổng tỷ lệ điểm phải bằng đúng 100% (hiện tại là ${rounded}%).`;
  }
  return null;
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const credits = parseBoundedInt(body.credits ?? 3, 1, 20);
  const totalChapters = parseBoundedInt(body.totalChapters ?? 1, 1, 50);
  const teacherName =
    typeof body.teacherName === "string" && body.teacherName.trim()
      ? body.teacherName.trim().slice(0, 150)
      : null;

  if (!name || name.length > 200) {
    return NextResponse.json(
      { error: "Tên môn học bắt buộc và tối đa 200 ký tự." },
      { status: 400 }
    );
  }
  if (!isPositiveInt(body.semesterId)) {
    return NextResponse.json({ error: "Học kỳ không hợp lệ." }, { status: 400 });
  }
  const semesterId = Number(body.semesterId);
  if (credits === null) {
    return NextResponse.json(
      { error: "Số tín chỉ phải là số nguyên từ 1 đến 20." },
      { status: 400 }
    );
  }
  if (totalChapters === null) {
    return NextResponse.json(
      { error: "Số chương phải là số nguyên từ 1 đến 50." },
      { status: 400 }
    );
  }

  const startDate = parseDateOnly(body.startDate);
  const endDate = parseDateOnly(body.endDate);
  if (!startDate || !endDate) {
    return NextResponse.json(
      { error: "Ngày bắt đầu và ngày kết thúc không hợp lệ." },
      { status: 400 }
    );
  }
  if (startDate.getTime() >= endDate.getTime()) {
    return NextResponse.json(
      { error: "Ngày bắt đầu phải nhỏ hơn ngày kết thúc." },
      { status: 400 }
    );
  }

  const pW = parseWeightField(body.processWeight);
  const prW = parseWeightField(body.practiceWeight);
  const mW = parseWeightField(body.midtermWeight);
  const fW = parseWeightField(body.finalWeight);
  if (!pW.ok) return NextResponse.json({ error: pW.error }, { status: 400 });
  if (!prW.ok) return NextResponse.json({ error: prW.error }, { status: 400 });
  if (!mW.ok) return NextResponse.json({ error: mW.error }, { status: 400 });
  if (!fW.ok) return NextResponse.json({ error: fW.error }, { status: 400 });

  const weightErr = validateWeightSum([pW.value, prW.value, mW.value, fW.value]);
  if (weightErr) {
    return NextResponse.json({ error: weightErr }, { status: 400 });
  }

  const parsedSchedules: ScheduleParseResult =
    body.schedules !== undefined
      ? parseSchedules(body.schedules)
      : { ok: true, items: [] };
  if (!parsedSchedules.ok) {
    return NextResponse.json({ error: parsedSchedules.error }, { status: 400 });
  }
  const scheduleItems = parsedSchedules.items;

  try {
    const semester = await prisma.semester.findFirst({
      where: { id: semesterId, userId: session.userId },
      select: { id: true },
    });
    if (!semester) {
      return NextResponse.json({ error: "Không tìm thấy học kỳ." }, { status: 404 });
    }

    const nameKey = normalizeKey(name);
    const dup = await prisma.subject.findUnique({
      where: { semesterId_nameKey: { semesterId, nameKey } },
      select: { id: true },
    });
    if (dup) {
      return NextResponse.json(
        { error: `Môn học "${name}" đã tồn tại trong học kỳ này.` },
        { status: 409 }
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const subject = await tx.subject.create({
        data: {
          userId: session.userId,
          semesterId,
          name,
          nameKey,
          teacherName,
          credits,
          totalChapters,
          startDate,
          endDate,
          originalEndDate: endDate,
          processWeight: pW.value,
          practiceWeight: prW.value,
          midtermWeight: mW.value,
          finalWeight: fW.value,
        },
        select: { id: true, name: true },
      });

      if (scheduleItems.length > 0) {
        await tx.subjectSchedule.createMany({
          data: scheduleItems.map((sc) => ({
            subjectId: subject.id,
            dayOfWeek: sc.dayOfWeek,
            startTime: sc.startTime,
            endTime: sc.endTime,
          })),
        });
      }

      for (let i = 1; i <= totalChapters; i++) {
        const chapTitle = `Chương ${i}`;
        const chapter = await tx.chapter.create({
          data: {
            subjectId: subject.id,
            chapterNumber: i,
            title: chapTitle,
            titleKey: normalizeKey(chapTitle),
          },
          select: { id: true },
        });

        await tx.goal.createMany({
          data: [
            {
              subjectId: subject.id,
              chapterId: chapter.id,
              title: "Học lý thuyết",
              titleKey: normalizeKey("Học lý thuyết"),
              sortOrder: 1,
            },
            {
              subjectId: subject.id,
              chapterId: chapter.id,
              title: "Học thực hành / làm bài tập",
              titleKey: normalizeKey("Học thực hành / làm bài tập"),
              sortOrder: 2,
            },
          ],
        });
      }

      return subject;
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    if (isDuplicateError(err)) {
      return NextResponse.json(
        { error: `Môn học "${name}" đã tồn tại trong học kỳ này.` },
        { status: 409 }
      );
    }
    console.error("POST /api/subjects error:", err);
    return NextResponse.json({ error: "Không thể tạo môn học." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  if (!isPositiveInt(body.subjectId)) {
    return NextResponse.json({ error: "ID môn học không hợp lệ." }, { status: 400 });
  }
  const subjectId = Number(body.subjectId);

  try {
    const existing = await prisma.subject.findFirst({
      where: { id: subjectId, userId: session.userId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy môn học." }, { status: 404 });
    }

    const updateData: SubjectUpdateData = {};

    const nextSemesterId =
      body.semesterId !== undefined ? Number(body.semesterId) : existing.semesterId;
    if (body.semesterId !== undefined && !isPositiveInt(body.semesterId)) {
      return NextResponse.json({ error: "Học kỳ không hợp lệ." }, { status: 400 });
    }
    if (nextSemesterId !== existing.semesterId) {
      const sem = await prisma.semester.findFirst({
        where: { id: nextSemesterId, userId: session.userId },
        select: { id: true },
      });
      if (!sem) {
        return NextResponse.json({ error: "Không tìm thấy học kỳ." }, { status: 404 });
      }
      updateData.semesterId = nextSemesterId;
    }

    const nextName =
      body.name !== undefined
        ? typeof body.name === "string"
          ? body.name.trim()
          : ""
        : existing.name;
    if (!nextName || nextName.length > 200) {
      return NextResponse.json(
        { error: "Tên môn học bắt buộc và tối đa 200 ký tự." },
        { status: 400 }
      );
    }
    const nextNameKey = normalizeKey(nextName);
    if (body.name !== undefined || nextSemesterId !== existing.semesterId) {
      const dup = await prisma.subject.findFirst({
        where: {
          semesterId: nextSemesterId,
          nameKey: nextNameKey,
          NOT: { id: subjectId },
        },
        select: { id: true },
      });
      if (dup) {
        return NextResponse.json(
          { error: `Môn học "${nextName}" đã tồn tại trong học kỳ này.` },
          { status: 409 }
        );
      }
      updateData.name = nextName;
      updateData.nameKey = nextNameKey;
    }

    if (body.credits !== undefined) {
      const credits = parseBoundedInt(body.credits, 1, 20);
      if (credits === null) {
        return NextResponse.json(
          { error: "Số tín chỉ phải là số nguyên từ 1 đến 20." },
          { status: 400 }
        );
      }
      updateData.credits = credits;
    }

    if (body.teacherName !== undefined) {
      updateData.teacherName =
        typeof body.teacherName === "string" && body.teacherName.trim()
          ? body.teacherName.trim().slice(0, 150)
          : null;
    }

    const nextStartDate =
      body.startDate !== undefined ? parseDateOnly(body.startDate) : existing.startDate;
    const nextEndDate =
      body.endDate !== undefined ? parseDateOnly(body.endDate) : existing.endDate;
    if (!nextStartDate || !nextEndDate) {
      return NextResponse.json(
        { error: "Ngày bắt đầu hoặc ngày kết thúc không hợp lệ." },
        { status: 400 }
      );
    }
    if (nextStartDate.getTime() >= nextEndDate.getTime()) {
      return NextResponse.json(
        { error: "Ngày bắt đầu phải nhỏ hơn ngày kết thúc." },
        { status: 400 }
      );
    }
    if (body.startDate !== undefined) updateData.startDate = nextStartDate;
    if (body.endDate !== undefined) {
      updateData.endDate = nextEndDate;
      if (
        nextEndDate.toISOString().slice(0, 10) !==
        existing.endDate.toISOString().slice(0, 10)
      ) {
        updateData.originalEndDate = existing.originalEndDate ?? existing.endDate;
        updateData.endDateUpdatedAt = new Date();
      }
    }

    const hasWeightUpdate =
      body.processWeight !== undefined ||
      body.practiceWeight !== undefined ||
      body.midtermWeight !== undefined ||
      body.finalWeight !== undefined;

    if (hasWeightUpdate) {
      const pW = parseWeightField(
        body.processWeight !== undefined
          ? body.processWeight
          : existing.processWeight !== null
            ? Number(existing.processWeight)
            : null
      );
      const prW = parseWeightField(
        body.practiceWeight !== undefined
          ? body.practiceWeight
          : existing.practiceWeight !== null
            ? Number(existing.practiceWeight)
            : null
      );
      const mW = parseWeightField(
        body.midtermWeight !== undefined
          ? body.midtermWeight
          : existing.midtermWeight !== null
            ? Number(existing.midtermWeight)
            : null
      );
      const fW = parseWeightField(
        body.finalWeight !== undefined
          ? body.finalWeight
          : existing.finalWeight !== null
            ? Number(existing.finalWeight)
            : null
      );
      if (!pW.ok) return NextResponse.json({ error: pW.error }, { status: 400 });
      if (!prW.ok) return NextResponse.json({ error: prW.error }, { status: 400 });
      if (!mW.ok) return NextResponse.json({ error: mW.error }, { status: 400 });
      if (!fW.ok) return NextResponse.json({ error: fW.error }, { status: 400 });

      const weightErr = validateWeightSum([pW.value, prW.value, mW.value, fW.value]);
      if (weightErr) {
        return NextResponse.json({ error: weightErr }, { status: 400 });
      }
      updateData.processWeight = pW.value;
      updateData.practiceWeight = prW.value;
      updateData.midtermWeight = mW.value;
      updateData.finalWeight = fW.value;
    }

    const parsedSchedules =
      body.schedules !== undefined ? parseSchedules(body.schedules) : null;
    if (parsedSchedules && !parsedSchedules.ok) {
      return NextResponse.json({ error: parsedSchedules.error }, { status: 400 });
    }
    const scheduleItems = parsedSchedules ? parsedSchedules.items : null;

    const updated = await prisma.$transaction(async (tx) => {
      const sub = await tx.subject.update({
        where: { id: subjectId },
        data: updateData,
        select: { id: true, name: true },
      });
      if (scheduleItems !== null) {
        await tx.subjectSchedule.deleteMany({ where: { subjectId } });
        if (scheduleItems.length > 0) {
          await tx.subjectSchedule.createMany({
            data: scheduleItems.map((sc) => ({
              subjectId,
              dayOfWeek: sc.dayOfWeek,
              startTime: sc.startTime,
              endTime: sc.endTime,
            })),
          });
        }
      }
      return sub;
    });

    return NextResponse.json(updated);
  } catch (err) {
    if (isDuplicateError(err)) {
      return NextResponse.json(
        { error: "Tên môn học đã tồn tại trong học kỳ này." },
        { status: 409 }
      );
    }
    console.error("PATCH /api/subjects error:", err);
    return NextResponse.json({ error: "Không thể cập nhật môn học." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session?.userId) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const body = await readJsonObject(req);
  if (!body) {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  if (!isPositiveInt(body.subjectId)) {
    return NextResponse.json({ error: "ID môn học không hợp lệ." }, { status: 400 });
  }
  const subjectId = Number(body.subjectId);

  try {
    const existing = await prisma.subject.findFirst({
      where: { id: subjectId, userId: session.userId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Không tìm thấy môn học." }, { status: 404 });
    }

    await prisma.subject.delete({ where: { id: subjectId } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/subjects error:", err);
    return NextResponse.json({ error: "Không thể xóa môn học." }, { status: 500 });
  }
}



