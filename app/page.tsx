// File: app/page.tsx
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/app/lib/prisma";
import { getSession } from "@/app/lib/auth";
import StudyFlowDashboard from "./components/StudyFlowDashboard";
import type {
  ComprehensionLevel,
  DashboardData,
  DayOfWeekCode,
  MistakeReasonCode,
  StudyLogItem,
} from "./components/studyflow/shared/types";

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
  if (!session?.userId) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
  });
  if (!user) {
    redirect("/login");
  }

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

  const alerts: DashboardData["alerts"] = [];
  const weakPoints: DashboardData["weakPoints"] = [];

  const subjects: DashboardData["subjects"] = rawSubjects.map((sub) => {
    const totalGoals = sub.chapters.reduce((acc, c) => acc + c.goals.length, 0);
    const doneGoals = sub.chapters.reduce(
      (acc, c) => acc + c.goals.filter((g) => g.isCompleted).length,
      0
    );
    const progressPercent =
      totalGoals > 0 ? Math.round((doneGoals / totalGoals) * 100) : 0;

    const completedChapters = sub.chapters.filter(
      (c) =>
        c.isCompleted ||
        (c.goals.length > 0 && c.goals.every((g) => g.isCompleted))
    ).length;

    const daysUntilExam = getDaysUntilDate(sub.endDate);

    let statusColor: "GREEN" | "YELLOW" | "RED" = "GREEN";
    if (daysUntilExam >= 0 && progressPercent < 30 && daysUntilExam <= 21) {
      statusColor = "RED";
      alerts.push({
        subjectId: sub.id,
        subjectName: sub.name,
        message: `${sub.name}: Mới đạt ${progressPercent}%, còn ${daysUntilExam} ngày nữa kết thúc môn học.`,
      });
    } else if (progressPercent < 80) {
      statusColor = "YELLOW";
    }

    // Gom nhật ký từ các Goal và lọc các mục tiêu có mức hiểu yếu (mức 3-4)
    const logEntries: { item: StudyLogItem; sortTime: number }[] = [];

    for (const ch of sub.chapters) {
      for (const g of ch.goals) {
        const weakCount = g.studyLogs.filter((l) => l.comprehensionLevel >= 3).length;
        if (weakCount > 0) {
          weakPoints.push({
            subjectId: sub.id,
            subjectName: sub.name,
            chapterId: ch.id,
            chapterNumber: ch.chapterNumber,
            goalId: g.id,
            goalTitle: g.title,
            notUnderstoodCount: weakCount,
            ratioPercent: Math.round((weakCount / Math.max(1, g.studyLogs.length)) * 100),
          });
        }

        for (const l of g.studyLogs) {
          const safeLevel = Math.min(
            4,
            Math.max(1, l.comprehensionLevel)
          ) as ComprehensionLevel;

          logEntries.push({
            sortTime: l.studiedAt.getTime(),
            item: {
              id: l.id,
              goalId: l.goalId,
              subjectId: sub.id,
              chapterId: ch.id,
              chapterNumber: ch.chapterNumber,
              lessonContent: l.lessonContent,
              durationMinutes: l.durationMinutes,
              comprehensionLevel: safeLevel,
              mistakeReason:
                l.mistakeReason !== null ? (l.mistakeReason as MistakeReasonCode) : null,
              note: l.note || "",
              fileName: l.fileName,
              fileUrl: l.fileUrl,
              createdAt: l.studiedAt.toLocaleDateString("vi-VN"),
              studiedAt: l.studiedAt.toISOString(),
              sessionMode: l.sessionMode,
              plannedDurationMinutes: l.plannedDurationMinutes,
              durationSeconds: l.durationSeconds,
            },
          });
        }
      }
    }

    logEntries.sort((a, b) => b.sortTime - a.sortTime);

    return {
      id: sub.id,
      name: sub.name,
      semesterId: sub.semesterId,
      teacherName: sub.teacherName || "",
      credits: sub.credits,
      totalChapters: sub.chapters.length,
      startDate: sub.startDate.toISOString().slice(0, 10),
      endDate: sub.endDate.toISOString().slice(0, 10),
      createdAt: sub.createdAt ? sub.createdAt.toISOString() : null,
      lastStudiedAt: sub.lastStudiedAt ? sub.lastStudiedAt.toISOString() : null,
      processWeight: sub.processWeight !== null ? Number(sub.processWeight) : null,
      practiceWeight: sub.practiceWeight !== null ? Number(sub.practiceWeight) : null,
      midtermWeight: sub.midtermWeight !== null ? Number(sub.midtermWeight) : null,
      finalWeight: sub.finalWeight !== null ? Number(sub.finalWeight) : null,
      schedules: sub.schedules.map((sc) => ({
        id: sc.id,
        dayOfWeek: sc.dayOfWeek as DayOfWeekCode,
        startTime: sc.startTime,
        endTime: sc.endTime,
      })),
      daysUntilExam,
      progressPercent,
      completedChapters,
      statusColor,
      chapters: sub.chapters.map((c) => ({
        id: c.id,
        subjectId: c.subjectId,
        chapterNumber: c.chapterNumber,
        title: c.title,
        isCompleted: c.isCompleted,
        goals: c.goals.map((g) => ({
          id: g.id,
          subjectId: g.subjectId,
          chapterId: g.chapterId,
          title: g.title,
          isCompleted: g.isCompleted,
        })),
      })),
      logs: logEntries.map((entry) => entry.item),
    };
  });

  const data: DashboardData = {
    user: {
      fullName: user.fullName,
      email: user.email,
      emailVerified: user.emailVerified,
      currentStreak: user.currentStreak,
      lastStudyDate: user.lastStudyDate ? user.lastStudyDate.toISOString() : null,
      createdAt: user.createdAt ? user.createdAt.toISOString() : null,
      themeColor: user.themeColor || "PURPLE",
      themeMode: user.themeMode === "LIGHT" ? "LIGHT" : "DARK",
      gender: user.gender,
      birthDate: user.birthDate ? user.birthDate.toISOString().slice(0, 10) : null,
      profilePromptDismissed: user.profilePromptDismissed,
    },
    semesters: semesters.map((s) => ({ id: s.id, name: s.name })),
    subjects,
    alerts,
    weakPoints,
    notes: notes.map((n) => ({
      id: n.id,
      title: n.title,
      content: n.content,
      subjectId: n.subjectId,
    })),
  };

  return <StudyFlowDashboard data={data} />;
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
      <DashboardLoader />
    </Suspense>
  );
}
