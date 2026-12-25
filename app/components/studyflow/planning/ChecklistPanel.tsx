// File: app/components/studyflow/planning/ChecklistPanel.tsx
"use client";
import { useState } from "react";
import {
    AlertTriangle, Check, CheckCircle2, ChevronDown, ChevronRight,
    Paperclip, Pencil, Plus, Target, Trash2,
} from "lucide-react";
import {
    ChapterItem,
    COMPREHENSION_CHOICES,
    ConfirmDialogState,
    GoalItem,
    MISTAKE_REASONS,
    StudyLogItem,
    SubjectItem,
} from "../shared/types";
import { normalizeText } from "../shared/utils";

type Props = {
    subject: SubjectItem;
    onOpenCreateLog: (preset?: { subjectId?: number; chapterId?: number; goalId?: number }) => void;
    onOpenEditLog: (chapterId: number, goal: GoalItem, log: StudyLogItem) => void;
    onConfirm: (dialog: ConfirmDialogState) => void;
    onToast: (type: "success" | "error" | "warning", message: string) => void;
    onRefresh: () => void;
};

export default function ChecklistPanel({
    subject,
    onOpenCreateLog,
    onOpenEditLog,
    onConfirm,
    onToast,
    onRefresh,
}: Props) {
    const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});

    // State Chương
    const [showAddChapter, setShowAddChapter] = useState(false);
    const [newChapterTitle, setNewChapterTitle] = useState("");
    const [newChapterGoals, setNewChapterGoals] = useState<{ key: string; title: string }[]>([]);
    const [chapterError, setChapterError] = useState("");
    const [editingChapterId, setEditingChapterId] = useState<number | null>(null);
    const [editingChapterTitle, setEditingChapterTitle] = useState("");

    // State Mục tiêu
    const [goalTargetChapter, setGoalTargetChapter] = useState<ChapterItem | null>(null);
    const [newGoalRows, setNewGoalRows] = useState<{ key: string; title: string }[]>([]);
    const [goalError, setGoalError] = useState("");
    const [editingGoalId, setEditingGoalId] = useState<number | null>(null);
    const [editingGoalTitle, setEditingGoalTitle] = useState("");
    const [missingLogGoal, setMissingLogGoal] = useState<{
        chapterId: number;
        goalId: number;
        goalTitle: string;
    } | null>(null);

    // ========== CHƯƠNG ==========
    function openAddChapter() {
        setNewChapterTitle(`Chương ${subject.chapters.length + 1}: `);
        setNewChapterGoals([
            { key: `g-${Date.now()}-1`, title: "Học lý thuyết" },
            { key: `g-${Date.now()}-2`, title: "Học thực hành / làm bài tập" },
        ]);
        setChapterError("");
        setShowAddChapter(true);
    }

    async function handleAddChapter(e: React.FormEvent) {
        e.preventDefault();
        setChapterError("");
        const title = newChapterTitle.trim();
        if (!title) return setChapterError("Tên chương là trường bắt buộc.");
        if (subject.chapters.some((c) => normalizeText(c.title) === normalizeText(title))) {
            return setChapterError(`Chương "${title}" đã tồn tại trong môn học này.`);
        }
        if (newChapterGoals.length === 0) {
            return setChapterError("Mỗi chương bắt buộc phải có ít nhất 1 mục tiêu.");
        }
        const goals = newChapterGoals.map((g) => g.title.trim());
        if (goals.some((t) => !t)) return setChapterError("Tên mục tiêu không được để trống.");

        const seen = new Set<string>();
        for (const t of goals) {
            const k = normalizeText(t);
            if (seen.has(k)) return setChapterError(`Mục tiêu "${t}" bị trùng tên.`);
            seen.add(k);
        }

        const res = await fetch("/api/chapters", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ subjectId: subject.id, title, goals }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            return setChapterError(err.error || "Không thể thêm chương mới.");
        }
        setShowAddChapter(false);
        onToast("success", `Đã thêm "${title}".`);
        onRefresh();
    }

    async function handleSaveChapterTitle(chap: ChapterItem) {
        const title = editingChapterTitle.trim();
        if (!title) return onToast("error", "Tên chương không được để trống.");
        if (
            subject.chapters.some(
                (c) => c.id !== chap.id && normalizeText(c.title) === normalizeText(title)
            )
        ) {
            return onToast("error", `Chương "${title}" đã tồn tại.`);
        }

        const res = await fetch("/api/chapters", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chapterId: chap.id, title }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            return onToast("error", err.error || "Không thể sửa tên chương.");
        }
        setEditingChapterId(null);
        onToast("success", "Đã cập nhật tên chương.");
        onRefresh();
    }

    function requestDeleteChapter(chap: ChapterItem) {
        const goalIds = new Set((chap.goals || []).map((g) => g.id));
        const logCount = subject.logs.filter((l) => goalIds.has(l.goalId)).length;
        const doneCount = (chap.goals || []).filter((g) => g.isCompleted).length;
        const warnings: string[] = [];
        if (logCount > 0) warnings.push(`${logCount} nhật ký học tập`);
        if (doneCount > 0) warnings.push(`${doneCount} mục tiêu đã hoàn thành`);

        onConfirm({
            title: "Xác nhận xóa chương",
            message: `Bạn có chắc chắn muốn xóa "${chap.title}"?`,
            warning: warnings.length > 0
                ? `Cảnh báo: Chương này hiện đang có ${warnings.join(" và ")}. Xóa sẽ mất toàn bộ dữ liệu liên quan.`
                : undefined,
            confirmText: "Đồng ý",
            danger: true,
            onConfirm: async () => {
                const res = await fetch("/api/chapters", {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ chapterId: chap.id }),
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    onToast("error", err.error || "Không thể xóa chương.");
                    return;
                }
                onToast("success", `Đã xóa "${chap.title}".`);
                onRefresh();
            },
        });
    }

    // ========== MỤC TIÊU ==========
    function openAddGoal(chap: ChapterItem) {
        setGoalTargetChapter(chap);
        setNewGoalRows([{ key: `row-${Date.now()}`, title: "" }]);
        setGoalError("");
    }

    async function handleAddGoal(e: React.FormEvent) {
        e.preventDefault();
        if (!goalTargetChapter) return;
        setGoalError("");
        const titles = newGoalRows.map((r) => r.title.trim());
        if (titles.length === 0 || titles.some((t) => !t)) {
            return setGoalError("Vui lòng nhập tên cho tất cả mục tiêu.");
        }

        const existing = new Set(
            (goalTargetChapter.goals || []).map((g) => normalizeText(g.title))
        );
        const batch = new Set<string>();
        for (const t of titles) {
            const k = normalizeText(t);
            if (existing.has(k)) {
                return setGoalError(`Mục tiêu "${t}" đã tồn tại trong "${goalTargetChapter.title}".`);
            }
            if (batch.has(k)) {
                return setGoalError(`Mục tiêu "${t}" bị trùng nhau trong danh sách.`);
            }
            batch.add(k);
        }

        const res = await fetch("/api/goals", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                subjectId: subject.id,
                chapterId: goalTargetChapter.id,
                titles,
            }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            return setGoalError(err.error || "Không thể thêm mục tiêu.");
        }
        const targetTitle = goalTargetChapter.title;
        setGoalTargetChapter(null);
        onToast("success", `Đã thêm ${titles.length} mục tiêu vào "${targetTitle}".`);
        onRefresh();
    }

    async function handleSaveGoalTitle(chap: ChapterItem, goal: GoalItem) {
        const title = editingGoalTitle.trim();
        if (!title) return onToast("error", "Tên mục tiêu không được để trống.");
        if (
            (chap.goals || []).some(
                (g) => g.id !== goal.id && normalizeText(g.title) === normalizeText(title)
            )
        ) {
            return onToast("error", `Mục tiêu "${title}" đã tồn tại trong chương này.`);
        }

        const res = await fetch("/api/goals", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ goalId: goal.id, title }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            return onToast("error", err.error || "Không thể sửa tên mục tiêu.");
        }
        setEditingGoalId(null);
        onToast("success", "Đã cập nhật tên mục tiêu.");
        onRefresh();
    }

    function requestDeleteGoal(chap: ChapterItem, goal: GoalItem) {
        if ((chap.goals || []).length <= 1) {
            return onToast(
                "warning",
                "Mỗi chương bắt buộc phải có ít nhất 1 mục tiêu nên không thể xóa mục tiêu cuối cùng."
            );
        }
        const logCount = subject.logs.filter((l) => l.goalId === goal.id).length;
        const warnings: string[] = [];
        if (logCount > 0) warnings.push(`đã có ${logCount} nhật ký học tập`);
        if (goal.isCompleted) warnings.push("đã được đánh dấu hoàn thành");

        onConfirm({
            title: "Xác nhận xóa mục tiêu",
            message: `Bạn có chắc chắn muốn xóa mục tiêu "${goal.title}"?`,
            warning: warnings.length > 0
                ? `Cảnh báo: Mục tiêu này ${warnings.join(" và ")}. Xóa sẽ mất dữ liệu liên quan.`
                : undefined,
            confirmText: "Đồng ý",
            danger: true,
            onConfirm: async () => {
                const res = await fetch("/api/goals", {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ goalId: goal.id }),
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    onToast("error", err.error || "Không thể xóa mục tiêu.");
                    return;
                }
                onToast("success", `Đã xóa mục tiêu "${goal.title}".`);
                onRefresh();
            },
        });
    }

    async function handleToggleGoalComplete(chap: ChapterItem, goal: GoalItem) {
        const logCount = subject.logs.filter((l) => l.goalId === goal.id).length;
        if (!goal.isCompleted && logCount === 0) {
            setMissingLogGoal({ chapterId: chap.id, goalId: goal.id, goalTitle: goal.title });
            return;
        }

        const res = await fetch("/api/goals", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ goalId: goal.id, isCompleted: !goal.isCompleted }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            return onToast("error", err.error || "Không thể cập nhật trạng thái mục tiêu.");
        }

        if (!goal.isCompleted) {
            const allDone = chap.goals.filter((g) => g.id !== goal.id).every((g) => g.isCompleted);
            onToast(
                "success",
                allDone
                    ? `Hoàn thành mục tiêu! "${chap.title}" tự động chuyển sang Hoàn thành.`
                    : `Đã đánh dấu hoàn thành "${goal.title}".`
            );
        } else {
            onToast("success", `Đã bỏ đánh dấu hoàn thành "${goal.title}".`);
        }
        onRefresh();
    }

    function requestDeleteLog(goal: GoalItem, log: StudyLogItem) {
        const goalLogs = subject.logs.filter((l) => l.goalId === log.goalId);
        const isLastOfCompleted = goal.isCompleted && goalLogs.length <= 1;

        onConfirm({
            title: "Xác nhận xóa nhật ký",
            message: `Bạn có chắc chắn muốn xóa nhật ký "${log.lessonContent}"?`,
            warning: isLastOfCompleted
                ? "Đây là nhật ký duy nhất của mục tiêu đang hoàn thành. Sau khi xóa, mục tiêu sẽ chuyển về chưa hoàn thành."
                : undefined,
            confirmText: "Đồng ý",
            danger: true,
            onConfirm: async () => {
                const res = await fetch("/api/logs", {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ logId: log.id }),
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    onToast("error", err.error || "Không thể xóa nhật ký.");
                    return;
                }
                onToast("success", "Đã xóa nhật ký học tập.");
                onRefresh();
            },
        });
    }

    return (
        <div className="flex-1 overflow-y-auto p-4 sm:p-7">
            <div className="max-w-4xl mx-auto space-y-4 pb-16">
                {subject.chapters.map((chap) => {
                    const isCollapsed = collapsed[chap.id] ?? false;
                    const goals = chap.goals || [];
                    const doneCount = goals.filter((g) => g.isCompleted).length;
                    const chapterCompleted =
                        chap.isCompleted || (goals.length > 0 && doneCount === goals.length);
                    const chapGoalIds = new Set(goals.map((g) => g.id));
                    const chapLogsCount = subject.logs.filter((l) => chapGoalIds.has(l.goalId)).length;

                    return (
                        <div
                            key={chap.id}
                            className={`rounded-2xl bg-[var(--bg-card)] border overflow-hidden transition shadow-sm ${chapterCompleted ? "border-emerald-500/60" : "border-[var(--border-card)]"
                                }`}
                        >
                            <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 hover:bg-[var(--bg-hover)] transition group">
                                {editingChapterId === chap.id ? (
                                    <div className="flex items-center gap-2 flex-1 min-w-0">
                                        <input
                                            autoFocus
                                            value={editingChapterTitle}
                                            onChange={(e) => setEditingChapterTitle(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === "Enter") handleSaveChapterTitle(chap);
                                                if (e.key === "Escape") setEditingChapterId(null);
                                            }}
                                            className="flex-1 min-w-0 bg-[var(--bg-input)] border border-[var(--accent-bright)] rounded-lg px-2.5 py-1 text-sm text-[var(--text-main)] focus:outline-none"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => handleSaveChapterTitle(chap)}
                                            className="px-2.5 py-1 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold shrink-0"
                                        >
                                            Lưu
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setEditingChapterId(null)}
                                            className="px-2 py-1 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-muted)] text-xs shrink-0"
                                        >
                                            Hủy
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        <div
                                            onClick={() =>
                                                setCollapsed((prev) => ({ ...prev, [chap.id]: !isCollapsed }))
                                            }
                                            className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer"
                                        >
                                            {isCollapsed ? (
                                                <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                                            ) : (
                                                <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                                            )}
                                            <span className="font-bold text-sm sm:text-base text-[var(--text-main)] truncate">
                                                {chap.title}
                                            </span>
                                            {chapterCompleted && (
                                                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/40 shrink-0">
                                                    <CheckCircle2 className="w-3 h-3" /> Hoàn thành
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <span className="text-[11px] sm:text-xs text-[var(--text-muted)] hidden sm:inline">
                                                {doneCount}/{goals.length} mục tiêu • {chapLogsCount} nhật ký
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditingChapterId(chap.id);
                                                    setEditingChapterTitle(chap.title);
                                                }}
                                                className="opacity-75 lg:opacity-0 lg:group-hover:opacity-100 p-1 rounded-md hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition"
                                            >
                                                <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => requestDeleteChapter(chap)}
                                                className="opacity-75 lg:opacity-0 lg:group-hover:opacity-100 p-1 rounded-md hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-500 transition"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>

                            {!isCollapsed && (
                                <div className="px-4 sm:px-5 pb-4 pt-2.5 border-t border-[var(--border-main)] space-y-4">
                                    {goals.map((goal) => {
                                        const goalLogs = subject.logs.filter((l) => l.goalId === goal.id);
                                        return (
                                            <div key={goal.id} className="space-y-2">
                                                <div className="flex items-center justify-between gap-2 group/goal">
                                                    {editingGoalId === goal.id ? (
                                                        <div className="flex items-center gap-2 flex-1 min-w-0">
                                                            <input
                                                                autoFocus
                                                                value={editingGoalTitle}
                                                                onChange={(e) => setEditingGoalTitle(e.target.value)}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === "Enter") handleSaveGoalTitle(chap, goal);
                                                                    if (e.key === "Escape") setEditingGoalId(null);
                                                                }}
                                                                className="flex-1 min-w-0 bg-[var(--bg-input)] border border-[var(--accent-bright)] rounded-lg px-2.5 py-1 text-xs sm:text-sm text-[var(--text-main)] focus:outline-none"
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() => handleSaveGoalTitle(chap, goal)}
                                                                className="px-2.5 py-1 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
                                                            >
                                                                Lưu
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setEditingGoalId(null)}
                                                                className="px-2 py-1 rounded-lg bg-[var(--bg-elevated)] text-[var(--text-muted)] text-xs"
                                                            >
                                                                Hủy
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleToggleGoalComplete(chap, goal)}
                                                                className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                                                            >
                                                                <span
                                                                    className={`w-4 h-4 rounded flex items-center justify-center border transition shrink-0 ${goal.isCompleted
                                                                            ? "bg-emerald-500 border-emerald-400 text-white"
                                                                            : "bg-[var(--bg-input)] border-[var(--border-input)] hover:border-[var(--accent-bright)]"
                                                                        }`}
                                                                >
                                                                    {goal.isCompleted && (
                                                                        <Check className="w-3 h-3" strokeWidth={3} />
                                                                    )}
                                                                </span>
                                                                <span
                                                                    className={`text-xs sm:text-sm font-semibold truncate ${goal.isCompleted
                                                                            ? "text-emerald-500 line-through"
                                                                            : "text-[var(--text-main)]"
                                                                        }`}
                                                                >
                                                                    {goal.title}
                                                                </span>
                                                                <span className="text-[11px] text-[var(--text-subtle)] shrink-0">
                                                                    ({goalLogs.length})
                                                                </span>
                                                            </button>

                                                            <div className="flex items-center gap-1 shrink-0">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setEditingGoalId(goal.id);
                                                                        setEditingGoalTitle(goal.title);
                                                                    }}
                                                                    className="opacity-70 lg:opacity-0 lg:group-hover/goal:opacity-100 p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                                                                >
                                                                    <Pencil className="w-3.5 h-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => requestDeleteGoal(chap, goal)}
                                                                    className="opacity-70 lg:opacity-0 lg:group-hover/goal:opacity-100 p-1 rounded hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-500"
                                                                >
                                                                    <Trash2 className="w-3.5 h-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        onOpenCreateLog({
                                                                            subjectId: subject.id,
                                                                            chapterId: chap.id,
                                                                            goalId: goal.id,
                                                                        })
                                                                    }
                                                                    className="flex items-center gap-1 text-[11px] sm:text-xs px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--accent)] text-[var(--text-body)] hover:text-white border border-[var(--border-input)] transition ml-0.5"
                                                                >
                                                                    <Plus className="w-3 h-3" />
                                                                    <span className="hidden sm:inline">Thêm nhật ký</span>
                                                                    <span className="sm:hidden">Log</span>
                                                                </button>
                                                            </div>
                                                        </>
                                                    )}
                                                </div>

                                                {goalLogs.map((log) => {
                                                    const lvInfo =
                                                        COMPREHENSION_CHOICES.find(
                                                            (c) => c.value === log.comprehensionLevel
                                                        ) || COMPREHENSION_CHOICES[3];
                                                    const reasonInfo = MISTAKE_REASONS.find(
                                                        (r) => r.value === log.mistakeReason
                                                    );

                                                    return (
                                                        <div
                                                            key={log.id}
                                                            className="ml-3 sm:ml-6 p-2.5 sm:p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-card)] flex items-start justify-between gap-2 group/log"
                                                        >
                                                            <div className="flex items-start gap-2.5 min-w-0">
                                                                <span
                                                                    className={`w-2.5 h-2.5 rounded-sm shrink-0 mt-1.5 ${lvInfo.dotClass}`}
                                                                    title={lvInfo.label}
                                                                />
                                                                <div className="min-w-0 space-y-0.5">
                                                                    <p className="text-[13px] font-medium text-[var(--text-main)] break-words">
                                                                        {log.lessonContent}
                                                                    </p>
                                                                    <p className="text-[11px] text-[var(--text-muted)]">
                                                                        {log.createdAt} • {log.durationMinutes} phút •{" "}
                                                                        <span>Mức {log.comprehensionLevel}</span>
                                                                        {reasonInfo && (
                                                                            <span className="text-amber-500">
                                                                                {" "}
                                                                                • Lỗi: {reasonInfo.label}
                                                                            </span>
                                                                        )}
                                                                    </p>
                                                                    {log.note && (
                                                                        <p className="text-xs text-[var(--text-subtle)] italic break-words">
                                                                            {log.note}
                                                                        </p>
                                                                    )}
                                                                    {log.fileName && (
                                                                        <a
                                                                            href={log.fileUrl || "#"}
                                                                            download={log.fileName}
                                                                            onClick={(e) => {
                                                                                if (!log.fileUrl) e.preventDefault();
                                                                            }}
                                                                            className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-bright)] hover:underline pt-0.5"
                                                                        >
                                                                            <Paperclip className="w-3 h-3" />
                                                                            <span>{log.fileName}</span>
                                                                        </a>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            <div className="flex items-center gap-0.5 shrink-0">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => onOpenEditLog(chap.id, goal, log)}
                                                                    className="opacity-75 lg:opacity-0 lg:group-hover/log:opacity-100 text-[var(--text-subtle)] hover:text-[var(--text-main)] p-1"
                                                                >
                                                                    <Pencil className="w-3.5 h-3.5" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => requestDeleteLog(goal, log)}
                                                                    className="opacity-75 lg:opacity-0 lg:group-hover/log:opacity-100 text-[var(--text-subtle)] hover:text-red-500 p-1"
                                                                >
                                                                    <Trash2 className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        );
                                    })}

                                    <button
                                        type="button"
                                        onClick={() => openAddGoal(chap)}
                                        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--accent-text)] border border-dashed border-[var(--accent-border)] transition"
                                    >
                                        <Target className="w-3.5 h-3.5 text-[var(--accent-bright)]" />
                                        <span>Thêm mục tiêu</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    );
                })}

                <button
                    type="button"
                    onClick={openAddChapter}
                    className="w-full py-2.5 rounded-xl border border-dashed border-[var(--border-input)] hover:border-[var(--accent-border)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center justify-center gap-1.5 transition"
                >
                    <Plus className="w-4 h-4 text-[var(--accent-bright)]" />
                    <span>Thêm chương</span>
                </button>
            </div>

            {/* Modal thêm chương */}
            {showAddChapter && (
                <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
                    <form
                        onSubmit={handleAddChapter}
                        className="bg-[var(--bg-card)] border border-[var(--border-input)] rounded-2xl p-5 sm:p-6 w-full max-w-md space-y-4 max-h-[90dvh] overflow-y-auto shadow-2xl"
                    >
                        <h3 className="font-bold text-lg text-[var(--text-main)]">Thêm chương mới</h3>
                        {chapterError && (
                            <p className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/40 text-xs text-red-500 flex items-center gap-1.5">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                <span>{chapterError}</span>
                            </p>
                        )}
                        <div>
                            <label className="text-[13px] text-[var(--text-muted)]">Tên chương *</label>
                            <input
                                autoFocus
                                value={newChapterTitle}
                                onChange={(e) => setNewChapterTitle(e.target.value)}
                                placeholder="VD: Chương 5: Cây nhị phân"
                                className="w-full bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-main)] mt-1"
                            />
                        </div>
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="text-[13px] text-[var(--text-muted)]">
                                    Mục tiêu trong chương (≥ 1) *
                                </label>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setNewChapterGoals((prev) => [
                                            ...prev,
                                            { key: `g-${Date.now()}`, title: "" },
                                        ])
                                    }
                                    className="text-xs text-[var(--accent-bright)] hover:underline font-medium"
                                >
                                    + Thêm mục tiêu
                                </button>
                            </div>
                            {newChapterGoals.map((g, idx) => (
                                <div key={g.key} className="flex items-center gap-2">
                                    <input
                                        placeholder={`Tên mục tiêu ${idx + 1}`}
                                        value={g.title}
                                        onChange={(e) =>
                                            setNewChapterGoals((prev) =>
                                                prev.map((row) =>
                                                    row.key === g.key ? { ...row, title: e.target.value } : row
                                                )
                                            )
                                        }
                                        className="flex-1 bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3 py-2 text-sm text-[var(--text-main)]"
                                    />
                                    <button
                                        type="button"
                                        disabled={newChapterGoals.length <= 1}
                                        onClick={() =>
                                            setNewChapterGoals((prev) => prev.filter((row) => row.key !== g.key))
                                        }
                                        className="p-2 rounded-lg text-[var(--text-subtle)] hover:text-red-500 disabled:opacity-30"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                        <div className="flex justify-end gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowAddChapter(false)}
                                className="px-4 py-2 text-[13px] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                            >
                                Hủy
                            </button>
                            <button
                                type="submit"
                                className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white px-4 py-2 rounded-xl text-[13px] font-semibold"
                            >
                                Lưu
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Modal thêm mục tiêu */}
            {goalTargetChapter && (
                <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
                    <form
                        onSubmit={handleAddGoal}
                        className="bg-[var(--bg-card)] border border-[var(--border-input)] rounded-2xl p-5 sm:p-6 w-full max-w-md space-y-4 max-h-[90dvh] overflow-y-auto shadow-2xl"
                    >
                        <div>
                            <h3 className="font-bold text-lg text-[var(--text-main)]">Thêm mục tiêu mới</h3>
                            <p className="text-xs text-[var(--text-muted)] mt-0.5">
                                Thuộc chương: <b className="text-[var(--text-main)]">{goalTargetChapter.title}</b>
                            </p>
                        </div>
                        {goalError && (
                            <p className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/40 text-xs text-red-500 flex items-center gap-1.5">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                <span>{goalError}</span>
                            </p>
                        )}
                        <div className="space-y-2">
                            {newGoalRows.map((row, idx) => (
                                <div key={row.key} className="flex items-center gap-2">
                                    <input
                                        autoFocus={idx === newGoalRows.length - 1}
                                        placeholder={`Tên mục tiêu ${idx + 1}...`}
                                        value={row.title}
                                        onChange={(e) =>
                                            setNewGoalRows((prev) =>
                                                prev.map((r) =>
                                                    r.key === row.key ? { ...r, title: e.target.value } : r
                                                )
                                            )
                                        }
                                        className="flex-1 bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-main)]"
                                    />
                                    {newGoalRows.length > 1 && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setNewGoalRows((prev) => prev.filter((r) => r.key !== row.key))
                                            }
                                            className="p-2 rounded-lg text-[var(--text-subtle)] hover:text-red-500"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            ))}
                            <button
                                type="button"
                                onClick={() =>
                                    setNewGoalRows((prev) => [...prev, { key: `row-${Date.now()}`, title: "" }])
                                }
                                className="inline-flex items-center gap-1 text-xs text-[var(--accent-bright)] hover:underline font-medium"
                            >
                                <Plus className="w-3.5 h-3.5" /> Thêm mục tiêu khác
                            </button>
                        </div>
                        <div className="flex justify-end gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={() => setGoalTargetChapter(null)}
                                className="px-4 py-2 text-[13px] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                            >
                                Hủy
                            </button>
                            <button
                                type="submit"
                                className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white px-4 py-2 rounded-xl text-[13px] font-semibold"
                            >
                                Lưu
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Cảnh báo chưa có nhật ký */}
            {missingLogGoal && (
                <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-[60]">
                    <div className="bg-[var(--bg-card)] border border-amber-500/60 rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
                                <AlertTriangle className="w-5 h-5 text-amber-500" />
                            </div>
                            <div>
                                <h3 className="font-bold text-base text-[var(--text-main)]">Chưa có nhật ký</h3>
                                <p className="text-xs text-[var(--text-body)] mt-1 leading-relaxed">
                                    Mục tiêu <b>&quot;{missingLogGoal.goalTitle}&quot;</b> chưa có nhật ký nào.
                                    Vui lòng bổ sung ít nhất 1 nhật ký học tập trước khi đánh dấu hoàn thành.
                                </p>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => setMissingLogGoal(null)}
                                className="px-3.5 py-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-main)]"
                            >
                                Đóng
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const t = missingLogGoal;
                                    setMissingLogGoal(null);
                                    onOpenCreateLog({
                                        subjectId: subject.id,
                                        chapterId: t.chapterId,
                                        goalId: t.goalId,
                                    });
                                }}
                                className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white px-4 py-2 rounded-xl text-xs font-semibold"
                            >
                                Thêm nhật ký ngay
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}


