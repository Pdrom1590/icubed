// File: app/components/studyflow/layout/MobileBottomNav.tsx
"use client";
import { BarChart3, BookOpen, FolderOpen, LayoutGrid } from "lucide-react";

type Props = {
    mobileDrawerOpen: boolean;
    mobilePanel: "MAIN" | "STATS";
    viewMode: "OVERVIEW" | "SUBJECT";
    onOpenDrawer: () => void;
    onSelectOverview: () => void;
    onSelectSubject: () => void;
    onSelectStats: () => void;
};

export default function MobileBottomNav({
    mobileDrawerOpen,
    mobilePanel,
    viewMode,
    onOpenDrawer,
    onSelectOverview,
    onSelectSubject,
    onSelectStats,
}: Props) {
    return (
        <nav className="lg:hidden h-14 bg-[var(--bg-header)] border-t border-[var(--border-main)] px-2 flex items-center justify-around shrink-0 z-30">
            <button
                type="button"
                onClick={onOpenDrawer}
                className={`flex flex-col items-center justify-center gap-1 flex-1 py-1 text-[11px] font-medium transition ${mobileDrawerOpen ? "text-[var(--accent-bright)]" : "text-[var(--text-muted)]"
                    }`}
            >
                <FolderOpen className="w-4 h-4" />
                <span>Môn học</span>
            </button>

            <button
                type="button"
                onClick={onSelectOverview}
                className={`flex flex-col items-center justify-center gap-1 flex-1 py-1 text-[11px] font-medium transition ${mobilePanel === "MAIN" && viewMode === "OVERVIEW"
                        ? "text-[var(--accent-bright)]"
                        : "text-[var(--text-muted)]"
                    }`}
            >
                <LayoutGrid className="w-4 h-4" />
                <span>Tổng quan</span>
            </button>

            <button
                type="button"
                onClick={onSelectSubject}
                className={`flex flex-col items-center justify-center gap-1 flex-1 py-1 text-[11px] font-medium transition ${mobilePanel === "MAIN" && viewMode === "SUBJECT"
                        ? "text-[var(--accent-bright)]"
                        : "text-[var(--text-muted)]"
                    }`}
            >
                <BookOpen className="w-4 h-4" />
                <span>Học tập</span>
            </button>

            <button
                type="button"
                onClick={onSelectStats}
                className={`flex flex-col items-center justify-center gap-1 flex-1 py-1 text-[11px] font-medium transition ${mobilePanel === "STATS"
                        ? "text-[var(--accent-bright)]"
                        : "text-[var(--text-muted)]"
                    }`}
            >
                <BarChart3 className="w-4 h-4" />
                <span>Thống kê</span>
            </button>
        </nav>
    );
}


