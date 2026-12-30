// File: app/components/StudyFlowDashboard.tsx
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, CheckSquare, FileText, FolderOpen, X } from "lucide-react";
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
import NotesWorkspace from "./studyflow/notes/NotesWorkspace";
import OverviewDashboard from "./studyflow/overview/OverviewDashboard";
import RightStatsPanel from "./studyflow/overview/RightStatsPanel";

export default function StudyFlowDashboard({ data }: { data: DashboardData }) {
  const router = useRouter();
  const [themeColor, setThemeColor] = useState(data.user.themeColor || "PURPLE");
  const [themeMode, setThemeMode] = useState<ThemeMode>(data.user.themeMode || "DARK");
  const [viewMode, setViewMode] = useState<"OVERVIEW" | "SUBJECT">("OVERVIEW");
  const [centerTab, setCenterTab] = useState<"CHECKLIST" | "NOTES">("CHECKLIST");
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
            <OverviewDashboard
              data={data}
              onSelectSubject={(id) => {
                setSelectedSubjectId(id);
                setViewMode("SUBJECT");
              }}
              onCreateSubject={() => setSubjectModal({ mode: "CREATE" })}
              onStartSuggestedLog={(opts) => openCreateLog(opts)}
            />
          ) : (
            <>
              <div className="px-4 sm:px-7 pt-5 bg-[var(--bg-card)] border-b border-[var(--border-main)] shrink-0">
                <div className="max-w-4xl mx-auto space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h1 className="text-xl sm:text-3xl font-extrabold text-[var(--text-main)] truncate">
                      {currentSubject.name}
                    </h1>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      Hoàn thành <b className="text-[var(--text-main)]">{currentProgress.percent}%</b> •{" "}
                      {currentProgress.done}/{currentProgress.total} mục tiêu •{" "}
                      {currentSubject.logs.length} nhật ký
                    </p>
                  </div>
                  <div
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium ${
                      currentSubject.daysUntilExam <= 7
                        ? "bg-red-500/10 border-red-500/40 text-red-500"
                        : "bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)]"
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>
                      {currentSubject.daysUntilExam >= 0
                        ? `Còn ${currentSubject.daysUntilExam} ngày (${formatDateVN(currentSubject.endDate)})`
                        : `Đã kết thúc (${formatDateVN(currentSubject.endDate)})`}
                    </span>
                  </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <button
                      type="button"
                      onClick={() => setCenterTab("CHECKLIST")}
                      className={`flex items-center gap-2 pb-2.5 text-sm font-semibold border-b-2 transition ${
                        centerTab === "CHECKLIST"
                          ? "border-[var(--accent-bright)] text-[var(--accent-bright)]"
                          : "border-transparent text-[var(--text-muted)]"
                      }`}
                    >
                      <CheckSquare className="w-4 h-4" /> Checklist
                    </button>
                    <button
                      type="button"
                      onClick={() => setCenterTab("NOTES")}
                      className={`flex items-center gap-2 pb-2.5 text-sm font-semibold border-b-2 transition ${
                        centerTab === "NOTES"
                          ? "border-[var(--accent-bright)] text-[var(--accent-bright)]"
                          : "border-transparent text-[var(--text-muted)]"
                      }`}
                    >
                      <FileText className="w-4 h-4" /> Ghi chú (
                      {data.notes.filter((n) => n.subjectId === currentSubject.id).length})
                    </button>
                  </div>
                </div>
              </div>

              {centerTab === "CHECKLIST" ? (
                <ChecklistPanel
                  subject={currentSubject}
                  onOpenCreateLog={(preset) => openCreateLog(preset)}
                  onOpenEditLog={handleOpenEditLog}
                  onConfirm={setConfirmDialog}
                  onToast={showToast}
                  onRefresh={() => router.refresh()}
                />
              ) : (
                <NotesWorkspace
                  initialNotes={data.notes}
                  subject={currentSubject}
                  userEmail={data.user.email}
                />
              )}
            </>
          )}
        </section>

        <RightStatsPanel
          visibleOnMobile={mobilePanel === "STATS"}
          viewMode={viewMode}
          currentSubject={currentSubject}
          allSubjects={data.subjects}
          weakPoints={data.weakPoints}
          onEditSubject={(sub) => setSubjectModal({ mode: "EDIT", editingSubject: sub })}
          onOpenCreateLog={(preset) => openCreateLog(preset)}
          onConfirm={setConfirmDialog}
          onToast={showToast}
          onRefresh={() => router.refresh()}
        />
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
            onNoteSaved={() => router.refresh()}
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
