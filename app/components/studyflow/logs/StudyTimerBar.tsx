// File: app/components/studyflow/logs/StudyTimerBar.tsx
"use client";
import { useEffect, useRef, useState } from "react";
import {
    BookOpen,
    Check,
    NotebookPen,
    Pause,
    Play,
    X,
} from "lucide-react";
import { NoteItem, SubjectItem } from "../shared/types";
import NotesWorkspace from "../notes/NotesWorkspace";

export type ActiveTimerState = {
    subjectId: number;
    subjectName: string;
    chapterId: number;
    chapterTitle: string;
    goalId: number;
    goalTitle: string;
    plannedMinutes: number;
    lessonContent?: string;
    accumulatedMs: number;
    startedAtMs: number | null;
    reachedTarget?: boolean;
};

export type TimerFinishDraft = {
    subjectId: number;
    chapterId: number;
    goalId: number;
    plannedMinutes: number;
    durationSeconds: number;
    lessonContent?: string;
};

export function getTimerElapsedMs(
    timer: ActiveTimerState,
    nowMs = Date.now()
): number {
    const maxMs = Math.max(1, timer.plannedMinutes) * 60 * 1000;
    const runningMs = timer.startedAtMs ? Math.max(0, nowMs - timer.startedAtMs) : 0;
    return Math.min(maxMs, timer.accumulatedMs + runningMs);
}

export function formatClockHMS(totalSeconds: number): string {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = safe % 60;
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

type Props = {
    timer: ActiveTimerState;
    subject: SubjectItem;
    notes: NoteItem[];
    userEmail: string;
    onTogglePause: () => void;
    onFinish: () => void;
    onDiscard: () => void;
    onReachTarget: () => void;
    onNoteSaved?: () => void;
};

export default function StudyTimerBar({
    timer,
    subject,
    notes,
    userEmail,
    onTogglePause,
    onFinish,
    onDiscard,
    onReachTarget,
    onNoteSaved,
}: Props) {
    const [nowMs, setNowMs] = useState(() => Date.now());
    const [showNotePanel, setShowNotePanel] = useState(false);
    const onReachTargetRef = useRef(onReachTarget);
    onReachTargetRef.current = onReachTarget;

    useEffect(() => {
        setNowMs(Date.now());
        if (timer.startedAtMs === null) return;
        const id = setInterval(() => setNowMs(Date.now()), 250);
        return () => clearInterval(id);
    }, [timer.startedAtMs, timer.accumulatedMs]);

    const maxMs = Math.max(1, timer.plannedMinutes) * 60 * 1000;
    const elapsedMs = getTimerElapsedMs(timer, nowMs);
    const elapsedSec = Math.floor(elapsedMs / 1000);
    const remainingSec = Math.max(0, Math.ceil((maxMs - elapsedMs) / 1000));
    const percent = Math.min(100, Math.round((elapsedMs / maxMs) * 100));
    const isPaused = timer.startedAtMs === null;

    useEffect(() => {
        if (elapsedMs >= maxMs && timer.startedAtMs !== null && !timer.reachedTarget) {
            onReachTargetRef.current();
        }
    }, [elapsedMs, maxMs, timer.startedAtMs, timer.reachedTarget]);

    return (
        <div className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
            <div
                className={`bg-[var(--bg-card)] border border-[var(--border-input)] rounded-3xl shadow-2xl w-full overflow-hidden transition-all duration-300 grid ${showNotePanel
                    ? "max-w-[96vw] xl:max-w-7xl h-[88dvh] grid-cols-1 lg:grid-cols-[380px_1fr]"
                    : "max-w-md grid-cols-1"
                    }`}
            >
                {/* CỘT TRÁI: ĐỒNG HỒ BẤM GIỜ */}
                <div className="relative p-6 sm:p-8 flex flex-col items-center justify-center text-center">
                    <button
                        type="button"
                        onClick={onDiscard}
                        title="Hủy buổi bấm giờ"
                        className="absolute top-4 right-4 p-2 rounded-xl text-[var(--text-subtle)] hover:text-red-500 hover:bg-red-500/10 transition"
                    >
                        <X className="w-4 h-4" />
                    </button>

                    <h2 className="text-lg sm:text-xl font-bold text-[var(--text-main)]">
                        {timer.reachedTarget
                            ? "Đã hoàn thành phiên học!"
                            : isPaused
                                ? "Phiên học đang tạm dừng"
                                : "Phiên học đang tiến hành..."}
                    </h2>
                    <p className="text-xs text-[var(--text-muted)] mt-1 max-w-xs truncate">
                        {timer.subjectName} • {timer.chapterTitle} • {timer.goalTitle}
                    </p>

                    <div className="my-6 w-28 h-28 rounded-3xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center relative">
                        <BookOpen className="w-12 h-12 text-[var(--accent-bright)]" />
                        <span
                            className={`absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full border-2 border-[var(--bg-card)] ${timer.reachedTarget
                                ? "bg-emerald-500"
                                : isPaused
                                    ? "bg-amber-400"
                                    : "bg-emerald-500 animate-pulse"
                                }`}
                        />
                    </div>

                    <p className="text-xs font-medium text-[var(--text-muted)]">
                        Thời gian học còn lại
                    </p>
                    <p className="font-mono text-4xl sm:text-5xl font-extrabold tracking-tight tabular-nums text-[var(--text-main)] mt-1">
                        {formatClockHMS(remainingSec)}
                    </p>
                    <p className="text-[11px] text-[var(--text-subtle)] mt-1 tabular-nums">
                        Đã học: {formatClockHMS(elapsedSec)} / {timer.plannedMinutes} phút
                    </p>

                    <div className="w-full h-2 bg-[var(--bg-elevated)] rounded-full overflow-hidden mt-5">
                        <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                            style={{ width: `${percent}%` }}
                        />
                    </div>

                    <p className="text-xs text-[var(--text-subtle)] mt-3 leading-relaxed">
                        {timer.reachedTarget
                            ? "Tuyệt vời! Bạn đã đạt mục tiêu, nhấn “Kết thúc phiên học” để lưu nhật ký nhé."
                            : "Nếu mệt, nhấn nút “Tạm dừng” nghỉ ngơi một tí rồi tiếp tục học nhé."}
                    </p>

                    <div className="flex flex-wrap items-center justify-center gap-2.5 mt-6 w-full">
                        {!timer.reachedTarget && (
                            <button
                                type="button"
                                onClick={onTogglePause}
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-[var(--accent-border)] bg-transparent hover:bg-[var(--bg-hover)] text-[var(--accent-bright)] transition"
                            >
                                {isPaused ? (
                                    <>
                                        <Play className="w-4 h-4" />
                                        <span>Tiếp tục</span>
                                    </>
                                ) : (
                                    <>
                                        <Pause className="w-4 h-4" />
                                        <span>Tạm dừng</span>
                                    </>
                                )}
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={onFinish}
                            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition"
                        >
                            <Check className="w-4 h-4" />
                            <span>Kết thúc phiên học</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                const wasOpen = showNotePanel;
                                setShowNotePanel(!wasOpen);
                                if (wasOpen) onNoteSaved?.();
                            }}
                            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition ${showNotePanel
                                ? "bg-[var(--accent-soft)] border-[var(--accent-bright)] text-[var(--accent-text)]"
                                : "bg-[var(--bg-elevated)] border-[var(--border-input)] hover:border-[var(--accent-border)] text-[var(--text-main)]"
                                }`}
                        >
                            <NotebookPen className="w-4 h-4 text-[var(--accent-bright)]" />
                            <span>Ghi chú</span>
                        </button>
                    </div>
                </div>

                {/* CỘT PHẢI: GIỮ MOUNT BẰNG CSS hidden ĐỂ KHÔNG MẤT STATE GHI CHÚ */}
                <div
                    className={`border-t lg:border-t-0 lg:border-l border-[var(--border-main)] bg-[var(--bg-surface)] flex-col min-h-0 overflow-hidden ${showNotePanel ? "flex" : "hidden"
                        }`}
                >
                    <div className="h-11 px-4 border-b border-[var(--border-main)] bg-[var(--bg-card)] flex items-center justify-between shrink-0">
                        <span className="text-xs sm:text-sm font-bold text-[var(--text-main)] flex items-center gap-1.5 truncate">
                            <NotebookPen className="w-4 h-4 text-[var(--accent-bright)] shrink-0" />
                            <span className="truncate">Ghi chú — {subject.name}</span>
                        </span>
                        <button
                            type="button"
                            onClick={() => {
                                setShowNotePanel(false);
                                onNoteSaved?.();
                            }}
                            title="Thu gọn ghi chú"
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-hover)]"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                        <NotesWorkspace
                            key={subject.id}
                            initialNotes={notes}
                            subject={subject}
                            userEmail={userEmail}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}


