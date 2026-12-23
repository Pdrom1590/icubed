// File: app/components/studyflow/shared/utils.ts
import {
    DailySuggestionItem,
    DashboardData,
    DayOfWeekCode,
    DAY_OF_WEEK_OPTIONS,
    ScheduleItem,
    SubjectItem,
} from "./types";

export const normalizeText = (text: string) =>
    text.trim().replace(/\s+/g, " ").toLowerCase();

export const isPositiveInteger = (raw: string) => {
    if (!raw.trim()) return false;
    const num = Number(raw);
    return Number.isInteger(num) && num > 0;
};

export const formatDayLabel = (code: DayOfWeekCode) =>
    DAY_OF_WEEK_OPTIONS.find((d) => d.code === code)?.label || `T${code}`;

export const formatDateVN = (dateStr?: string) => {
    if (!dateStr) return "—";
    const parts = dateStr.slice(0, 10).split("-");
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
};

export const formatHoursMinutes = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h === 0 ? `${m} phút` : `${h} giờ ${m} phút`;
};

export const formatScheduleSummary = (schedules: ScheduleItem[] = []) =>
    schedules.length === 0
        ? "Chưa thiết lập"
        : [...schedules]
            .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
            .map((s) => `${formatDayLabel(s.dayOfWeek)} (${s.startTime}-${s.endTime})`)
            .join(", ");

function parseLooseDate(raw?: string | null): Date | null {
    if (!raw) return null;
    const trimmed = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        const [y, m, d] = trimmed.split("-").map(Number);
        return new Date(y, m - 1, d);
    }
    if (/^\d{2}\/\d{2}\/\d{4}/.test(trimmed)) {
        const [d, m, y] = trimmed.slice(0, 10).split("/").map(Number);
        return new Date(y, m - 1, d);
    }
    const dt = new Date(trimmed);
    return Number.isNaN(dt.getTime()) ? null : dt;
}

function getLatestDate(dates: (Date | null | undefined)[]): Date | null {
    const valid = dates.filter((d): d is Date => Boolean(d));
    if (valid.length === 0) return null;
    return valid.sort((a, b) => b.getTime() - a.getTime())[0];
}

export function diffDaysFromToday(date: Date): number {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(date);
    target.setHours(0, 0, 0, 0);
    return Math.floor((today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));
}

export function getSubjectProgress(sub: SubjectItem | null) {
    if (!sub) return { totalGoals: 0, doneGoals: 0, remainingGoals: 0, percent: 0 };
    const totalGoals = sub.chapters.reduce((sum, c) => sum + (c.goals?.length || 0), 0);
    const doneGoals = sub.chapters.reduce(
        (sum, c) => sum + (c.goals?.filter((g) => g.isCompleted).length || 0),
        0
    );
    const percent =
        totalGoals > 0 ? Math.round((doneGoals / totalGoals) * 100) : sub.progressPercent;
    return {
        totalGoals,
        doneGoals,
        remainingGoals: Math.max(0, totalGoals - doneGoals),
        percent,
    };
}

/** Màu trạng thái tiến độ môn học theo đúng file mô tả: Xám = 0%, Đỏ < 50%, Vàng 50–99%, Xanh = 100% */
export type ProgressBadgeColor = "GRAY" | "RED" | "YELLOW" | "GREEN";

export function getSubjectProgressColor(percent: number): ProgressBadgeColor {
    if (percent <= 0) return "GRAY";
    if (percent < 50) return "RED";
    if (percent < 100) return "YELLOW";
    return "GREEN";
}

export function getSubjectLatestStudyDate(sub: SubjectItem): Date | null {
    return (
        [
            parseLooseDate(sub.lastStudiedAt),
            ...(sub.logs || []).map((l) => parseLooseDate(l.studiedAt || l.createdAt)),
        ]
            .filter((d): d is Date => Boolean(d))
            .sort((a, b) => b.getTime() - a.getTime())[0] ?? null
    );
}

/**
 * Số ngày gián đoạn của 1 môn:
 * - Đã có nhật ký học: tính từ buổi học gần nhất.
 * - Chưa học lần nào: tính từ mốc muộn nhất trong (ngày bắt đầu môn, ngày thêm môn, ngày tạo tài khoản).
 */
export function getSubjectGapDays(
    sub: SubjectItem,
    userCreatedAt?: string | null
): number {
    const latestSubDate = getSubjectLatestStudyDate(sub);
    const refDate =
        latestSubDate ??
        getLatestDate([
            parseLooseDate(sub.startDate),
            parseLooseDate(sub.createdAt),
            parseLooseDate(userCreatedAt),
        ]);

    return refDate ? Math.max(0, diffDaysFromToday(refDate)) : 0;
}

/** 5 mức ưu tiên cảnh báo theo đúng bảng trong Mo-ta-chuc-nang.pdf */
export type PrioritizedAlert = {
    priority: 1 | 2 | 3 | 4 | 5;
    severity: "RED" | "YELLOW";
    subject: SubjectItem;
    gapDays: number;
    progress: number;
    daysLeft: number;
    message: string;
    firstPendingGoal?: { chapterId: number; goalId: number };
};

export function computePrioritizedAlerts(data: DashboardData): {
    overallInactiveDays: number;
    alerts: PrioritizedAlert[];
} {
    const allLogs = data.subjects.flatMap((s) => s.logs || []);
    const latestOverallDate = getLatestDate([
        parseLooseDate(data.user.lastStudyDate),
        ...allLogs.map((l) => parseLooseDate(l.studiedAt || l.createdAt)),
    ]);

    const userCreatedDate = parseLooseDate(data.user.createdAt);
    const overallInactiveDays = latestOverallDate
        ? Math.max(0, diffDaysFromToday(latestOverallDate))
        : data.subjects.length > 0 && userCreatedDate
            ? Math.max(0, diffDaysFromToday(userCreatedDate))
            : 0;

    const alerts: PrioritizedAlert[] = [];

    for (const sub of data.subjects) {
        const { percent } = getSubjectProgress(sub);
        if (percent >= 100) continue;

        const gapDays = getSubjectGapDays(sub, data.user.createdAt);
        const daysLeft = sub.daysUntilExam;

        let firstPendingGoal: { chapterId: number; goalId: number } | undefined;
        for (const chap of sub.chapters) {
            const g = chap.goals.find((x) => !x.isCompleted);
            if (g) {
                firstPendingGoal = { chapterId: chap.id, goalId: g.id };
                break;
            }
        }

        if (gapDays >= 7 && percent < 80 && daysLeft <= 14) {
            alerts.push({
                priority: 1,
                severity: "RED",
                subject: sub,
                gapDays,
                progress: percent,
                daysLeft,
                firstPendingGoal,
                message: `Cảnh báo gấp: Bạn đã ${gapDays} ngày chưa học ${sub.name}, tiến độ mới đạt ${percent}% và chỉ còn ${Math.max(0, daysLeft)} ngày là kết thúc môn.`,
            });
        } else if (gapDays < 7 && percent < 80 && daysLeft <= 14) {
            alerts.push({
                priority: 2,
                severity: "RED",
                subject: sub,
                gapDays,
                progress: percent,
                daysLeft,
                firstPendingGoal,
                message: `Bạn giữ nhịp tốt (${gapDays} ngày gần nhất), nhưng ${sub.name} mới đạt ${percent}% và chỉ còn ${Math.max(0, daysLeft)} ngày — ưu tiên các chương còn yếu nhé.`,
            });
        } else if (gapDays >= 7 && percent < 80 && daysLeft > 14) {
            alerts.push({
                priority: 3,
                severity: "YELLOW",
                subject: sub,
                gapDays,
                progress: percent,
                daysLeft,
                firstPendingGoal,
                message: `Bạn đã ${gapDays} ngày chưa học ${sub.name} (tiến độ ${percent}%). Còn ${daysLeft} ngày nữa — hãy quay lại ôn tập để kịp lộ trình.`,
            });
        } else if (gapDays >= 7 && percent >= 80 && percent < 100 && daysLeft <= 14) {
            alerts.push({
                priority: 4,
                severity: "YELLOW",
                subject: sub,
                gapDays,
                progress: percent,
                daysLeft,
                firstPendingGoal,
                message: `Sắp hoàn thành! ${sub.name} còn ${Math.max(0, daysLeft)} ngày nữa là kết thúc, hãy ôn nốt phần còn lại sau ${gapDays} ngày gián đoạn.`,
            });
        } else if (gapDays >= 7 && percent >= 80 && percent < 100 && daysLeft > 14) {
            alerts.push({
                priority: 5,
                severity: "YELLOW",
                subject: sub,
                gapDays,
                progress: percent,
                daysLeft,
                firstPendingGoal,
                message: `Bạn đã đạt ${percent}% ${sub.name} và còn ${daysLeft} ngày. Dành chút thời gian duy trì nhịp học nhé!`,
            });
        }
    }

    alerts.sort((a, b) => a.priority - b.priority || a.daysLeft - b.daysLeft);
    return { overallInactiveDays, alerts };
}

/** Giữ lại alias để các component cũ (Header) không bị lỗi import */
export function computeInactivityAlerts(data: DashboardData) {
    const { overallInactiveDays, alerts } = computePrioritizedAlerts(data);
    return {
        overallInactiveDays,
        inactiveSubjects: alerts
            .filter((a) => a.gapDays >= 7)
            .map((a) => ({
                subject: a.subject,
                daysSinceLastStudy: a.gapDays,
                neverStudied: !getSubjectLatestStudyDate(a.subject),
            })),
    };
}

/** Lịch học tự gợi ý: phân bổ đều các mục tiêu chưa hoàn thành từ hôm nay tới ngày kết thúc */
export type ScheduledSuggestionItem = DailySuggestionItem & {
    suggestedDate: string; // dd/MM
    suggestedDateIso: string; // YYYY-MM-DD
    priorityScore: number;
};

export function computeStudySchedule(data: DashboardData): {
    totalRemaining: number;
    items: ScheduledSuggestionItem[];
} {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const candidates: (DailySuggestionItem & {
        daysLeft: number;
        score: number;
    })[] = [];

    for (const sub of data.subjects) {
        const { percent } = getSubjectProgress(sub);
        if (percent >= 100) continue;

        const gapDays = getSubjectGapDays(sub, data.user.createdAt);

        for (const chap of sub.chapters) {
            for (const goal of chap.goals) {
                if (goal.isCompleted) continue;

                const goalLogs = sub.logs.filter((l) => l.goalId === goal.id);
                const hasWeakLog = goalLogs.some((l) => l.comprehensionLevel >= 3);

                let score = 0;
                const reasons: string[] = [];

                if (sub.daysUntilExam >= 0 && sub.daysUntilExam <= 14) {
                    score += 50 - sub.daysUntilExam;
                    reasons.push(`Còn ${sub.daysUntilExam} ngày kết thúc môn`);
                }
                if (gapDays >= 7) {
                    score += 30;
                    reasons.push(`Gián đoạn ${gapDays} ngày`);
                }
                if (hasWeakLog) {
                    score += 35;
                    reasons.push("Mức hiểu còn yếu (mức 3–4)");
                }
                if (reasons.length === 0) {
                    reasons.push("Giữ nhịp hoàn thành lộ trình môn học");
                }

                candidates.push({
                    subjectId: sub.id,
                    subjectName: sub.name,
                    chapterId: chap.id,
                    chapterTitle: chap.title,
                    goalId: goal.id,
                    goalTitle: goal.title,
                    suggestedMins: hasWeakLog ? 60 : 45,
                    reason: reasons.join(" • "),
                    daysLeft: Math.max(1, sub.daysUntilExam),
                    score,
                });
            }
        }
    }

    candidates.sort((a, b) => b.score - a.score || a.daysLeft - b.daysLeft);

    const total = candidates.length;
    if (total === 0) return { totalRemaining: 0, items: [] };

    const maxSpanDays = Math.max(
        1,
        Math.min(
            30,
            candidates.reduce((m, c) => Math.max(m, c.daysLeft), 1)
        )
    );

    const items: ScheduledSuggestionItem[] = candidates.map((c, idx) => {
        const offsetDays =
            total === 1 ? 0 : Math.floor((idx * maxSpanDays) / total);
        const dt = new Date(today);
        dt.setDate(today.getDate() + Math.min(offsetDays, c.daysLeft));
        const dd = String(dt.getDate()).padStart(2, "0");
        const mm = String(dt.getMonth() + 1).padStart(2, "0");
        return {
            subjectId: c.subjectId,
            subjectName: c.subjectName,
            chapterId: c.chapterId,
            chapterTitle: c.chapterTitle,
            goalId: c.goalId,
            goalTitle: c.goalTitle,
            suggestedMins: c.suggestedMins,
            reason: c.reason,
            suggestedDate: `${dd}/${mm}`,
            suggestedDateIso: dt.toISOString().slice(0, 10),
            priorityScore: c.score,
        };
    });

    return { totalRemaining: total, items };
}

/** Giữ lại alias cũ nếu nơi nào còn dùng */
export function computeDailySuggestions(data: DashboardData): DailySuggestionItem[] {
    return computeStudySchedule(data).items.slice(0, 2);
}


