// File: app/page.tsx
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/app/lib/prisma";
import { getSession } from "@/app/lib/auth";


const normalizeKey = (text: string) =>
  text.trim().replace(/\s+/g, " ").toLowerCase();

function getDaysUntilDate(targetDate: Date): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = targetDate.toISOString().slice(0, 10).split("-").map(Number);
  const targetMidnight = new Date(y, m - 1, d);
  return Math.ceil((targetMidnight.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

async function DashboardLoader() {
  const session = await getSession();
  if (!session?.userId) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
  });
  if (!user) redirect("/login");

  // 1. Tạo sẵn Học kỳ 1, Học kỳ 2 mặc định nếu tài khoản chưa có học kỳ
  let semesters = await prisma.semester.findMany({
    where: { userId: user.id },
    orderBy: { orderIndex: "asc" },
  });

  if (semesters.length === 0) {
    await prisma.semester.createMany({
      data: [
        {
          name: "Học kỳ 1",
          nameKey: normalizeKey("Học kỳ 1"),
          orderIndex: 1,
          userId: user.id,
        },
        {
          name: "Học kỳ 2",
          nameKey: normalizeKey("Học kỳ 2"),
          orderIndex: 2,
          userId: user.id,
        },
      ],
      skipDuplicates: true,
    });
    semesters = await prisma.semester.findMany({
      where: { userId: user.id },
      orderBy: { orderIndex: "asc" },
    });
  }

  // 2. Truy vấn đầy đủ dữ liệu theo schema mới (Subject -> Schedules, Chapters -> Goals -> StudyLogs)
  const rawSubjects = await prisma.subject.findMany({
    where: { userId: user.id },
    include: {
      schedules: { orderBy: { dayOfWeek: "asc" } },
      chapters: {
        orderBy: { chapterNumber: "asc" },
        include: {
          goals: {
            orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
            include: {
              studyLogs: { orderBy: { studiedAt: "desc" } },
            },
          },
        },
      },
    },
    orderBy: { id: "asc" },
  });

  const notes = await prisma.note.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
  });


}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen bg-[#141418] text-[#9ca3af] flex items-center justify-center text-sm">
          Đang tải không gian học tập...
        </div>
      }
    >
    </Suspense>
  );
}