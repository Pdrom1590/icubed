// File: app/components/studyflow/layout/TopHeader.tsx
"use client";
import { useState } from "react";
import {
  Box,
  Flame,
  LogOut,
  Menu,
  Moon,
  Palette,
  Plus,
  Sun,
  Timer,
  UserRound,
} from "lucide-react";
import { ACCOUNT_THEME_OPTIONS, DashboardData, ThemeMode } from "../shared/types";

type Props = {
  user: DashboardData["user"];
  alerts?: { id: string; title: string }[];
  themeColor: string;
  themeMode: ThemeMode;
  onToggleThemeMode: () => void;
  onSelectThemeColor: (color: string) => void;
  onOpenMobileDrawer: () => void;
  onOpenCreateLog: () => void;
  onOpenCreateSubject: () => void;
  onOpenProfile?: () => void;
  onSelectSubject?: (subjectId: number) => void;
  onToast: (type: "success" | "error" | "warning", msg: string) => void;
  onRefresh: () => void;
};

export default function TopHeader({
  user,
  themeColor,
  themeMode,
  onToggleThemeMode,
  onSelectThemeColor,
  onOpenMobileDrawer,
  onOpenCreateLog,
  onOpenCreateSubject,
  onOpenProfile,
}: Props) {
  const [paletteOpen, setPaletteOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.href = "/login";
  }

  return (
    <header className="h-14 bg-[var(--bg-header)] border-b border-[var(--border-main)] px-3 sm:px-4 flex items-center justify-between gap-2 shrink-0 z-30">
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileDrawer}
          className="lg:hidden p-2 rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
          aria-label="Mở danh sách môn học"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center shrink-0">
          <Box className="w-4 h-4 text-[var(--accent-bright)]" />
        </div>
        <span className="font-extrabold tracking-tight text-sm sm:text-base text-[var(--text-main)] truncate">
          ICUBED
        </span>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-semibold">
          <Flame className="w-3.5 h-3.5" />
          {user.currentStreak} ngày
        </span>

        <button
          type="button"
          onClick={onOpenCreateLog}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition"
        >
          <Timer className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Ghi buổi học</span>
        </button>

        <button
          type="button"
          onClick={onOpenCreateSubject}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-input)] hover:border-[var(--accent-border)] text-xs font-semibold text-[var(--text-main)] transition"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Thêm môn</span>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setPaletteOpen((v) => !v)}
            className="p-2 rounded-xl hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
            title="Chọn bảng màu nhấn"
          >
            <Palette className="w-4 h-4" />
          </button>
          {paletteOpen && (
            <div className="absolute right-0 mt-2 w-44 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-card)] shadow-xl p-2 space-y-1 z-50">
              {ACCOUNT_THEME_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onSelectThemeColor(opt.id);
                    setPaletteOpen(false);
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-medium ${
                    themeColor === opt.id
                      ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                      : "text-[var(--text-body)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: opt.dot }}
                  />
                  <span>{opt.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleThemeMode}
          className="p-2 rounded-xl hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
          title="Đổi giao diện Sáng / Tối"
        >
          {themeMode === "DARK" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {onOpenProfile && (
          <button
            type="button"
            onClick={onOpenProfile}
            className="p-2 rounded-xl hover:bg-[var(--bg-hover)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
            title="Hồ sơ cá nhân"
          >
            <UserRound className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="p-2 rounded-xl hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-400"
          title="Đăng xuất"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
