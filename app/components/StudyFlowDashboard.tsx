// File: app/components/StudyFlowDashboard.tsx
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart3, FolderOpen, LayoutGrid, X } from "lucide-react";
import { DashboardData, ThemeMode, ToastState } from "./studyflow/shared/types";
import { ToastBanner } from "./studyflow/shared/FeedbackUI";
import TopHeader from "./studyflow/layout/TopHeader";
import MobileBottomNav from "./studyflow/layout/MobileBottomNav";
import ProfileOnboardingModal from "./studyflow/layout/ProfileOnboardingModal";

export default function StudyFlowDashboard({ data }: { data: DashboardData }) {
  const router = useRouter();
  const [themeColor, setThemeColor] = useState(data.user.themeColor || "PURPLE");
  const [themeMode, setThemeMode] = useState<ThemeMode>(data.user.themeMode || "DARK");
  const [viewMode, setViewMode] = useState<"OVERVIEW" | "SUBJECT">("OVERVIEW");
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<"MAIN" | "STATS">("MAIN");
  const [toast, setToast] = useState<ToastState>(null);
  const [showProfileModal, setShowProfileModal] = useState(
    data.user.profilePromptDismissed === false
  );

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", themeColor);
    document.documentElement.setAttribute("data-mode", themeMode);
  }, [themeColor, themeMode]);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        if (res.status === 401) {
          const d = await res.json().catch(() => null);
          const q = d?.reason === "OTHER_DEVICE" ? "?reason=other_device" : "";
          window.location.href = `/login${q}`;
        }
      } catch {}
    };
    const timer = window.setInterval(checkSession, 20000);
    window.addEventListener("focus", checkSession);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", checkSession);
    };
  }, []);

  const showToast = (type: "success" | "error" | "warning", message: string) => {
    setToast({ type, message });
    window.setTimeout(() => setToast(null), 3500);
  };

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
        onOpenCreateLog={() => showToast("warning", "Module phiên học sẽ tích hợp ở bước T3-02.")}
        onOpenCreateSubject={() => showToast("warning", "Module môn học sẽ tích hợp ở bước T3-02.")}
        onOpenProfile={() => setShowProfileModal(true)}
        onToast={showToast}
        onRefresh={() => router.refresh()}
      />

      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileDrawerOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[var(--bg-sidebar)] border-r border-[var(--border-main)] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-[var(--text-main)] flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-[var(--accent-bright)]" />
                Học kỳ & Môn học
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--text-subtle)]">
              Đã tạo {data.semesters.length} học kỳ mặc định.
            </p>
          </aside>
        </div>
      )}

      {/* Khung 3 cột chính */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Cột 1: Sidebar Học kỳ & Môn học */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[var(--bg-sidebar)] border-r border-[var(--border-main)] p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--text-subtle)]">
            <FolderOpen className="w-4 h-4 text-[var(--accent-bright)]" />
            Cột 1 — Học kỳ & Môn học
          </div>
          {data.semesters.map((s) => (
            <div
              key={s.id}
              className="px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] text-sm font-semibold text-[var(--text-main)]"
            >
              {s.name}
            </div>
          ))}
        </aside>

        {/* Cột 2: Không gian học tập trung tâm */}
        <main
          className={`flex-1 min-w-0 overflow-y-auto p-4 sm:p-6 ${
            mobilePanel === "STATS" ? "hidden lg:block" : "block"
          }`}
        >
          <div className="max-w-3xl mx-auto rounded-3xl bg-[var(--bg-card)] border border-[var(--border-card)] p-6 space-y-3">
            <div className="flex items-center gap-2 text-[var(--accent-bright)] font-bold text-sm">
              <LayoutGrid className="w-4 h-4" />
              Cột 2 — Không gian làm việc chính ({viewMode})
            </div>
            <h1 className="text-xl font-extrabold text-[var(--text-main)]">
              Chào mừng {data.user.fullName} đến với ICUBED
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              Khung 3 cột, chế độ Sáng/Tối và 5 bảng màu nhấn đã sẵn sàng để gắn các module Học kỳ, Checklist, Ghi chú và Thống kê.
            </p>
          </div>
        </main>

        {/* Cột 3: Bảng thống kê bên phải */}
        <aside
          className={`w-full lg:w-80 shrink-0 bg-[var(--bg-sidebar)] border-l border-[var(--border-main)] p-4 overflow-y-auto ${
            mobilePanel === "STATS" ? "block" : "hidden lg:block"
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--text-subtle)] mb-3">
            <BarChart3 className="w-4 h-4 text-[var(--accent-bright)]" />
            Cột 3 — Thống kê & Cảnh báo
          </div>
          <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-card)] p-4 text-xs text-[var(--text-muted)]">
            Chuỗi học hiện tại: <strong className="text-[var(--text-main)]">{data.user.currentStreak} ngày</strong>
          </div>
        </aside>
      </div>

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
    </div>
  );
}
