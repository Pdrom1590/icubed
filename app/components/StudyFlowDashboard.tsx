// File: app/components/StudyFlowDashboard.tsx
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart3, BookOpen, Calendar, FolderOpen, Plus, X } from "lucide-react";
import {
  ConfirmDialogState,
  DashboardData,
  GoalItem,
  StudyLogItem,
  SubjectItem,
  ThemeMode,
  ToastState,
} from "./studyflow/shared/types";
import { formatDateVN, getSubjectProgress } from "./studyflow/shared/utils";
import { ConfirmDialog, ToastBanner } from "./studyflow/shared/FeedbackUI";
import TopHeader from "./studyflow/layout/TopHeader";
import MobileBottomNav from "./studyflow/layout/MobileBottomNav";
import ProfileOnboardingModal from "./studyflow/layout/ProfileOnboardingModal";
import SemesterSidebar from "./studyflow/planning/SemesterSidebar";
import SubjectModal from "./studyflow/planning/SubjectModal";
import ChecklistPanel from "./studyflow/planning/ChecklistPanel";
import LogModal from "./studyflow/logs/LogModal";
import StudyTimerBar, {
  ActiveTimerState,
  getTimerElapsedMs,
  TimerFinishDraft,
} from "./studyflow/logs/StudyTimerBar";

export default function StudyFlowDashboard({ data }: { data: DashboardData }) {
  const router = useRouter();
  const [themeColor, setThemeColor] = useState(data.user.themeColor || "PURPLE");
  const [themeMode, setThemeMode] = useState<ThemeMode>(data.user.themeMode || "DARK");
  const [viewMode, setViewMode] = useState<"OVERVIEW" | "SUBJECT">("OVERVIEW");
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(
    data.subjects[0]?.id ?? null
  );
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<"MAIN" | "STATS">("MAIN");
  const [toast, setToast] = useState<ToastState>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>(null);
  const [showProfileModal, setShowProfileModal] = useState(
    data.user.profilePromptDismissed === false
  );

  const [subjectModal, setSubjectModal] = useState<{
    mode: "CREATE" | "EDIT";
    presetSemesterId?: string;
    editingSubject?: SubjectItem | null;
  } | null>(null);

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logPreset, setLogPreset] = useState<
    { subjectId?: number; chapterId?: number; goalId?: number } | undefined
  >(undefined);
  const [editingLog, setEditingLog] = useState<{
    subjectId: number;
    chapterId: number;
    goalId: number;
    log: StudyLogItem;
  } | null>(null);
  const [timerFinishDraft, setTimerFinishDraft] = useState<TimerFinishDraft | null>(null);
  const [activeTimer, setActiveTimer] = useState<ActiveTimerState | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", themeColor);
    document.documentElement.setAttribute("data-mode", themeMode);
  }, [themeColor, themeMode]);

  const showToast = (type: "success" | "error" | "warning", message: string) => {
    setToast({ type, message });
    window.setTimeout(() => setToast(null), 3500);
  };

  const currentSubject =
    data.subjects.find((s) => s.id === selectedSubjectId) || data.subjects[0] || null;
  const currentProgress = getSubjectProgress(currentSubject);

  async function handleToggleThemeMode() {
    const next: ThemeMode = themeMode === "DARK" ? "LIGHT" : "DARK";
    setThemeMode(next);
    await fetch("/api/user/theme", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ themeMode: next }),
    }).catch(() => {});
  }

  async function handleSelectThemeColor(nextColor: string) {
    setThemeColor(nextColor);
    await fetch("/api/user/theme", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ themeColor: nextColor }),
    }).catch(() => {});
  }

  function openCreateLog(preset?: { subjectId?: number; chapterId?: number; goalId?: number }) {
    setEditingLog(null);
    setTimerFinishDraft(null);
    setLogPreset(preset);
    setLogModalOpen(true);
  }

  function handleOpenEditLog(chapterId: number, goal: GoalItem, log: StudyLogItem) {
    if (!currentSubject) return;
    setTimerFinishDraft(null);
    setEditingLog({ subjectId: currentSubject.id, chapterId, goalId: goal.id, log });
    setLogModalOpen(true);
  }

  function handleStartTimer(draft: {
    subjectId: number;
    chapterId: number;
    goalId: number;
    plannedMinutes: number;
    lessonContent?: string;
  }) {
    const sub = data.subjects.find((s) => s.id === draft.subjectId);
    const ch = sub?.chapters.find((c) => c.id === draft.chapterId);
    const g = ch?.goals.find((x) => x.id === draft.goalId);
    if (!sub || !ch || !g) return;
    setLogModalOpen(false);
    setActiveTimer({
      subjectId: sub.id,
      subjectName: sub.name,
      chapterId: ch.id,
      chapterTitle: ch.title,
      goalId: g.id,
      goalTitle: g.title,
      plannedMinutes: draft.plannedMinutes,
      lessonContent: draft.lessonContent,
      accumulatedMs: 0,
      startedAtMs: Date.now(),
    });
  }

  function handleToggleTimerPause() {
    setActiveTimer((prev) => {
      if (!prev) return null;
      if (prev.startedAtMs !== null) {
        return {
          ...prev,
          accumulatedMs: getTimerElapsedMs(prev, Date.now()),
          startedAtMs: null,
        };
      }
      return { ...prev, startedAtMs: Date.now() };
    });
  }

  function handleFinishTimer() {
    if (!activeTimer) return;
    const elapsedSec = Math.max(1, Math.floor(getTimerElapsedMs(activeTimer, Date.now()) / 1000));
    setTimerFinishDraft({
      subjectId: activeTimer.subjectId,
      chapterId: activeTimer.chapterId,
      goalId: activeTimer.goalId,
      plannedMinutes: activeTimer.plannedMinutes,
      durationSeconds: elapsedSec,
      lessonContent: activeTimer.lessonContent,
    });
    setActiveTimer(null);
    setLogModalOpen(true);
  }

  return (
    <div className="h-dvh flex flex-col bg-[var(--bg-app)] text-[var(--text-body)] overflow-hidden">
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      <TopHeader
        user={data.user}
        alerts={[]}
        themeColor={themeColor}
        themeMode={themeMode}
        onToggleThemeMode={handleToggleThemeMode}
        onSelectThemeColor={handleSelectThemeColor}
        onOpenMobileDrawer={() => setMobileDrawerOpen(true)}
        onOpenCreateLog={() =>
          openCreateLog(currentSubject ? { subjectId: currentSubject.id } : undefined)
        }
        onOpenCreateSubject={() => setSubjectModal({ mode: "CREATE" })}
        onOpenProfile={() => setShowProfileModal(true)}
        onToast={showToast}
        onRefresh={() => router.refresh()}
      />

      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileDrawerOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[var(--bg-sidebar)] border-r border-[var(--border-main)] flex flex-col min-h-0">
            <div className="p-3 border-b border-[var(--border-main)] flex items-center justify-between">
              <span className="font-bold text-sm text-[var(--text-main)] flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-[var(--accent-bright)]" /> Danh sách môn học
              </span>
              <button type="button" onClick={() => setMobileDrawerOpen(false)} className="p-1.5">
                <X className="w-4 h-4" />
              </button>
            </div>
            <SemesterSidebar
              semesters={data.semesters}
              subjects={data.subjects}
              viewMode={viewMode}
              selectedSubjectId={currentSubject?.id ?? null}
              onSelectOverview={() => {
                setViewMode("OVERVIEW");
                setMobileDrawerOpen(false);
              }}
              onSelectSubject={(id) => {
                setSelectedSubjectId(id);
                setViewMode("SUBJECT");
                setMobileDrawerOpen(false);
              }}
              onOpenCreateSubject={(semId) => {
                setMobileDrawerOpen(false);
                setSubjectModal({ mode: "CREATE", presetSemesterId: semId });
              }}
              onConfirm={setConfirmDialog}
              onToast={showToast}
              onRefresh={() => router.refresh()}
            />
          </aside>
        </div>
      )}

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[var(--bg-sidebar)] border-r border-[var(--border-main)] min-h-0">
          <SemesterSidebar
            semesters={data.semesters}
            subjects={data.subjects}
            viewMode={viewMode}
            selectedSubjectId={currentSubject?.id ?? null}
            onSelectOverview={() => setViewMode("OVERVIEW")}
            onSelectSubject={(id) => {
              setSelectedSubjectId(id);
              setViewMode("SUBJECT");
            }}
            onOpenCreateSubject={(semId) =>
              setSubjectModal({ mode: "CREATE", presetSemesterId: semId })
            }
            onConfirm={setConfirmDialog}
            onToast={showToast}
            onRefresh={() => router.refresh()}
          />
        </aside>

        <section
          className={`${
            mobilePanel === "MAIN" ? "flex" : "hidden lg:flex"
          } flex-1 flex-col bg-[var(--bg-surface)] min-w-0 min-h-0 relative`}
        >
          {viewMode === "OVERVIEW" || !currentSubject ? (
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div className="max-w-3xl mx-auto space-y-4">
                <div className="rounded-3xl bg-[var(--bg-card)] border border-[var(--border-card)] p-6 flex items-center justify-between gap-4">
                  <div>
                    <h1 className="text-xl font-extrabold text-[var(--text-main)]">
                      Tổng quan môn học ({data.subjects.length})
                    </h1>
                    <p className="text-sm text-[var(--text-muted)]">
                      Chọn một môn bên trái hoặc tạo môn mới để quản lý chương, mục tiêu và nhật ký học.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubjectModal({ mode: "CREATE" })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold shrink-0"
                  >
                    <Plus className="w-4 h-4" /> Thêm môn
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  {data.subjects.map((sub) => {
                    const prog = getSubjectProgress(sub);
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          setSelectedSubjectId(sub.id);
                          setViewMode("SUBJECT");
                        }}
                        className="text-left rounded-2xl bg-[var(--bg-card)] border border-[var(--border-card)] hover:border-[var(--accent-border)] p-4 space-y-2 transition"
                      >
                        <div className="font-bold text-sm text-[var(--text-main)] flex items-center gap-2">
                          <BookOpen className="w-4 h-4 text-[var(--accent-bright)]" />
                          <span className="truncate">{sub.name}</span>
                        </div>
                        <div className="text-xs text-[var(--text-muted)] flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatDateVN(sub.startDate)} — {formatDateVN(sub.endDate)}
                        </div>
                        <div className="text-xs font-semibold text-[var(--accent-text)]">
                          Tiến độ: {prog.percent}% ({sub.logs.length} nhật ký)
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="px-4 sm:px-7 py-4 bg-[var(--bg-card)] border-b border-[var(--border-main)] shrink-0">
                <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--text-main)] truncate">
                      {currentSubject.name}
                    </h1>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      Hoàn thành <b className="text-[var(--text-main)]">{currentProgress.percent}%</b> •{" "}
                      {currentProgress.doneGoals}/{currentProgress.totalGoals} mục tiêu •{" "}
                      {currentSubject.logs.length} nhật ký
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSubjectModal({ mode: "EDIT", editingSubject: currentSubject })
                      }
                      className="px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-input)] text-xs font-semibold"
                    >
                      Sửa môn
                    </button>
                    <button
                      type="button"
                      onClick={() => openCreateLog({ subjectId: currentSubject.id })}
                      className="px-3 py-1.5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold"
                    >
                      + Ghi buổi học
                    </button>
                  </div>
                </div>
              </div>

              <ChecklistPanel
                subject={currentSubject}
                onOpenCreateLog={(preset) => openCreateLog(preset)}
                onOpenEditLog={handleOpenEditLog}
                onConfirm={setConfirmDialog}
                onToast={showToast}
                onRefresh={() => router.refresh()}
              />
            </>
          )}
        </section>

        <aside
          className={`w-full lg:w-80 shrink-0 bg-[var(--bg-sidebar)] border-l border-[var(--border-main)] p-4 overflow-y-auto ${
            mobilePanel === "STATS" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--text-subtle)] mb-3">
            <BarChart3 className="w-4 h-4 text-[var(--accent-bright)]" /> Nhật ký gần đây
          </div>
          <div className="space-y-2">
            {(currentSubject?.logs || []).slice(0, 6).map((l) => (
              <div
                key={l.id}
                className="p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] text-xs space-y-1"
              >
                <div className="font-semibold text-[var(--text-main)]">{l.lessonContent}</div>
                <div className="text-[var(--text-muted)]">
                  {l.durationMinutes} phút • Mức hiểu {l.comprehensionLevel}/4 • {l.createdAt}
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {activeTimer && (() => {
        const timerSubject = data.subjects.find((s) => s.id === activeTimer.subjectId);
        if (!timerSubject) return null;
        return (
          <StudyTimerBar
            timer={activeTimer}
            subject={timerSubject}
            notes={data.notes}
            userEmail={data.user.email}
            onTogglePause={handleToggleTimerPause}
            onFinish={handleFinishTimer}
            onDiscard={() => setActiveTimer(null)}
            onReachTarget={() => showToast("success", "Đã đạt thời lượng mục tiêu phiên học!")}
          />
        );
      })()}

      <MobileBottomNav
        mobileDrawerOpen={mobileDrawerOpen}
        mobilePanel={mobilePanel}
        viewMode={viewMode}
        onOpenDrawer={() => setMobileDrawerOpen(true)}
        onSelectOverview={() => {
          setViewMode("OVERVIEW");
          setMobilePanel("MAIN");
        }}
        onSelectSubject={() => {
          setViewMode("SUBJECT");
          setMobilePanel("MAIN");
        }}
        onSelectStats={() => setMobilePanel("STATS")}
      />

      {showProfileModal && (
        <ProfileOnboardingModal
          user={data.user}
          isOnboarding={data.user.profilePromptDismissed === false}
          onClose={() => setShowProfileModal(false)}
          onSuccess={(msg) => {
            setShowProfileModal(false);
            showToast("success", msg);
            router.refresh();
          }}
        />
      )}

      {subjectModal && (
        <SubjectModal
          mode={subjectModal.mode}
          semesters={data.semesters}
          presetSemesterId={subjectModal.presetSemesterId}
          editingSubject={subjectModal.editingSubject}
          onClose={() => setSubjectModal(null)}
          onSuccess={(msg, createdId) => {
            setSubjectModal(null);
            if (createdId) {
              setSelectedSubjectId(createdId);
              setViewMode("SUBJECT");
            }
            showToast("success", msg);
            router.refresh();
          }}
        />
      )}

      {logModalOpen && (
        <LogModal
          subjects={data.subjects}
          preset={logPreset}
          editing={editingLog}
          timerDraft={timerFinishDraft}
          onStartTimer={handleStartTimer}
          onClose={() => {
            setLogModalOpen(false);
            setEditingLog(null);
            setTimerFinishDraft(null);
          }}
          onSuccess={(msg) => {
            setLogModalOpen(false);
            setEditingLog(null);
            setTimerFinishDraft(null);
            showToast("success", msg);
            router.refresh();
          }}
        />
      )}

      <ConfirmDialog dialog={confirmDialog} onClose={() => setConfirmDialog(null)} />
    </div>
  );
}
