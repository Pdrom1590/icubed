// File: app/components/studyflow/planning/SemesterSidebar.tsx
"use client";
import { useState } from "react";
import {
    AlertTriangle, Check, ChevronDown, ChevronRight, Folder, FolderOpen,
    LayoutGrid, Pencil, Plus, Trash2, X,
} from "lucide-react";
import { ConfirmDialogState, SubjectItem } from "../shared/types";
import { normalizeText } from "../shared/utils";

type Props = {
    semesters: { id: number; name: string }[];
    subjects: SubjectItem[];
    viewMode: "OVERVIEW" | "SUBJECT";
    selectedSubjectId: number | null;
    onSelectOverview: () => void;
    onSelectSubject: (id: number) => void;
    onOpenCreateSubject: (semId?: string) => void;
    onConfirm: (dialog: ConfirmDialogState) => void;
    onToast: (type: "success" | "error" | "warning", message: string) => void;
    onRefresh: () => void;
};

export default function SemesterSidebar({
    semesters,
    subjects,
    viewMode,
    selectedSubjectId,
    onSelectOverview,
    onSelectSubject,
    onOpenCreateSubject,
    onConfirm,
    onToast,
    onRefresh,
}: Props) {
    const [expanded, setExpanded] = useState<Record<number, boolean>>(
        Object.fromEntries(semesters.map((s) => [s.id, true]))
    );

    // Thêm học kỳ
    const [showAddSemester, setShowAddSemester] = useState(false);
    const [semesterName, setSemesterName] = useState("");
    const [semesterError, setSemesterError] = useState("");

    // Sửa tên học kỳ inline
    const [editingSemesterId, setEditingSemesterId] = useState<number | null>(null);
    const [editingSemesterName, setEditingSemesterName] = useState("");

    // Sửa tên môn inline
    const [editingSubjectId, setEditingSubjectId] = useState<number | null>(null);
    const [editingSubjectName, setEditingSubjectName] = useState("");

    async function handleAddSemester(e: React.FormEvent) {
        e.preventDefault();
        const trimmed = semesterName.trim();
        if (!trimmed) return setSemesterError("Tên học kỳ không được để trống.");
        if (semesters.some((s) => normalizeText(s.name) === normalizeText(trimmed))) {
            return setSemesterError(`Học kỳ "${trimmed}" đã tồn tại.`);
        }

        const res = await fetch("/api/semesters", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: trimmed }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            return setSemesterError(err.error || "Không thể tạo học kỳ.");
        }
        const created: { id: number; name: string } = await res.json();
        setExpanded((prev) => ({ ...prev, [created.id]: true }));
        setShowAddSemester(false);
        setSemesterName("");
        setSemesterError("");
        onToast("success", `Đã thêm học kỳ "${created.name}".`);
        onRefresh();
    }

    async function handleSaveSemesterName(semesterId: number) {
        const trimmed = editingSemesterName.trim();
        if (!trimmed) return onToast("error", "Tên học kỳ không được để trống.");
        if (
            semesters.some(
                (s) => s.id !== semesterId && normalizeText(s.name) === normalizeText(trimmed)
            )
        ) {
            return onToast("error", `Học kỳ "${trimmed}" đã tồn tại.`);
        }

        const res = await fetch("/api/semesters", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ semesterId, name: trimmed }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            return onToast("error", err.error || "Không thể cập nhật tên học kỳ.");
        }
        setEditingSemesterId(null);
        onToast("success", "Đã cập nhật tên học kỳ.");
        onRefresh();
    }

    function requestDeleteSemester(e: React.MouseEvent, sem: { id: number; name: string }) {
        e.stopPropagation();
        const semSubjects = subjects.filter((s) => s.semesterId === sem.id);
        if (semSubjects.length > 0) {
            return onToast(
                "warning",
                `Không thể xóa "${sem.name}" vì đang có ${semSubjects.length} môn học. Vui lòng xóa hết môn học trước.`
            );
        }

        onConfirm({
            title: "Xác nhận xóa học kỳ",
            message: `Bạn có chắc chắn muốn xóa học kỳ "${sem.name}"?`,
            confirmText: "Đồng ý",
            danger: true,
            onConfirm: async () => {
                const res = await fetch("/api/semesters", {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ semesterId: sem.id }),
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    onToast("error", err.error || "Không thể xóa học kỳ.");
                    return;
                }
                onToast("success", `Đã xóa học kỳ "${sem.name}".`);
                onRefresh();
            },
        });
    }

    async function handleSaveSubjectName(subjectId: number) {
        const trimmed = editingSubjectName.trim();
        if (!trimmed) return onToast("error", "Tên môn học không được để trống.");

        const res = await fetch("/api/subjects", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ subjectId, name: trimmed }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            return onToast("error", err.error || "Không thể sửa tên môn học.");
        }
        setEditingSubjectId(null);
        onToast("success", "Đã cập nhật tên môn học.");
        onRefresh();
    }

    function requestDeleteSubject(sub: SubjectItem) {
        const logCount = (sub.logs || []).length;
        onConfirm({
            title: "Xác nhận xóa môn học",
            message: `Bạn có chắc chắn muốn xóa môn học "${sub.name}"?`,
            warning:
                logCount > 0
                    ? `Cảnh báo: Môn học này đã có ${logCount} nhật ký học tập. Toàn bộ chương, mục tiêu và nhật ký liên quan sẽ bị mất.`
                    : undefined,
            confirmText: "Đồng ý",
            danger: true,
            onConfirm: async () => {
                const res = await fetch("/api/subjects", {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ subjectId: sub.id }),
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    onToast("error", err.error || "Không thể xóa môn học.");
                    return;
                }
                onToast("success", `Đã xóa môn học "${sub.name}".`);
                onRefresh();
            },
        });
    }

    return (
        <>
            <div className="p-3.5 space-y-4 flex-1 overflow-y-auto">
                <div>
                    <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-subtle)] mb-1.5">
                        Tổng quan
                    </p>
                    <button
                        type="button"
                        onClick={onSelectOverview}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition ${viewMode === "OVERVIEW"
                            ? "bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]"
                            : "text-[var(--text-body)] hover:bg-[var(--bg-hover)]"
                            }`}
                    >
                        <LayoutGrid className="w-4 h-4 text-[var(--accent-bright)]" />
                        <span>Tổng quan</span>
                    </button>
                </div>

                <div>
                    <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-subtle)] mb-1.5">
                        Thư mục môn học
                    </p>

                    <div className="space-y-2">
                        {semesters.length === 0 ? (
                            <p className="text-xs text-[var(--text-subtle)] px-2 italic">
                                Chưa có học kỳ nào.
                            </p>
                        ) : (
                            semesters.map((sem) => {
                                const isOpen = expanded[sem.id] ?? true;
                                const semSubjects = subjects.filter((s) => s.semesterId === sem.id);
                                const isEditingSem = editingSemesterId === sem.id;

                                return (
                                    <div key={sem.id}>
                                        <div className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] group gap-1">
                                            {isEditingSem ? (
                                                <div className="flex items-center gap-1 flex-1 min-w-0">
                                                    <input
                                                        autoFocus
                                                        value={editingSemesterName}
                                                        onChange={(e) => setEditingSemesterName(e.target.value)}
                                                        onKeyDown={(e) => {
                                                            if (e.key === "Enter") handleSaveSemesterName(sem.id);
                                                            if (e.key === "Escape") setEditingSemesterId(null);
                                                        }}
                                                        className="flex-1 min-w-0 bg-[var(--bg-input)] border border-[var(--accent-bright)] rounded px-2 py-0.5 text-xs text-[var(--text-main)] focus:outline-none"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSaveSemesterName(sem.id)}
                                                        className="p-1 rounded bg-[var(--accent)] text-white"
                                                    >
                                                        <Check className="w-3 h-3" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditingSemesterId(null)}
                                                        className="p-1 rounded bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                                                    >
                                                        <X className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            ) : (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setExpanded((prev) => ({ ...prev, [sem.id]: !isOpen }))
                                                        }
                                                        className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-main)] flex-1 text-left min-w-0"
                                                    >
                                                        {isOpen ? (
                                                            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" />
                                                        ) : (
                                                            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" />
                                                        )}
                                                        {isOpen ? (
                                                            <FolderOpen className="w-4 h-4 text-[var(--accent-bright)] shrink-0" />
                                                        ) : (
                                                            <Folder className="w-4 h-4 text-[var(--accent-bright)] shrink-0" />
                                                        )}
                                                        <span className="truncate">{sem.name}</span>
                                                    </button>

                                                    <div className="flex items-center gap-0.5 shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setEditingSemesterId(sem.id);
                                                                setEditingSemesterName(sem.name);
                                                            }}
                                                            className="opacity-70 lg:opacity-0 lg:group-hover:opacity-100 w-6 h-6 rounded-md hover:bg-[var(--bg-elevated)] text-[var(--text-subtle)] hover:text-[var(--text-main)] flex items-center justify-center transition"
                                                            title={`Sửa tên ${sem.name}`}
                                                        >
                                                            <Pencil className="w-3 h-3" />
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={(e) => requestDeleteSemester(e, sem)}
                                                            className={`opacity-70 lg:opacity-0 lg:group-hover:opacity-100 w-6 h-6 rounded-md flex items-center justify-center transition ${semSubjects.length > 0
                                                                ? "text-[var(--text-subtle)] opacity-40 cursor-not-allowed"
                                                                : "text-[var(--text-subtle)] hover:bg-red-500/15 hover:text-red-500"
                                                                }`}
                                                            title={
                                                                semSubjects.length > 0
                                                                    ? "Chỉ xóa được học kỳ chưa có môn học"
                                                                    : `Xóa ${sem.name}`
                                                            }
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => onOpenCreateSubject(sem.id.toString())}
                                                            className="w-6 h-6 rounded-md bg-[var(--bg-elevated)] hover:bg-[var(--accent)] text-[var(--text-muted)] hover:text-white flex items-center justify-center transition"
                                                            title={`Thêm môn vào ${sem.name}`}
                                                        >
                                                            <Plus className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </>
                                            )}
                                        </div>

                                        {isOpen && (
                                            <div className="mt-1 space-y-1 pl-2">
                                                {semSubjects.length === 0 ? (
                                                    <p className="text-xs text-[var(--text-subtle)] px-4 py-1 italic">
                                                        Chưa có môn
                                                    </p>
                                                ) : (
                                                    semSubjects.map((sub) => {
                                                        const isSelected =
                                                            viewMode === "SUBJECT" && selectedSubjectId === sub.id;
                                                        const pctColor =
                                                            sub.progressPercent <= 0
                                                                ? "text-[var(--text-subtle)]"
                                                                : sub.progressPercent < 50
                                                                    ? "text-red-500"
                                                                    : sub.progressPercent < 100
                                                                        ? "text-amber-500"
                                                                        : "text-emerald-500";
                                                        const dotColor =
                                                            sub.progressPercent <= 0
                                                                ? "bg-slate-400"
                                                                : sub.progressPercent < 50
                                                                    ? "bg-red-500"
                                                                    : sub.progressPercent < 100
                                                                        ? "bg-amber-400"
                                                                        : "bg-emerald-500";

                                                        if (editingSubjectId === sub.id) {
                                                            return (
                                                                <div key={sub.id} className="flex items-center gap-1 px-2 py-1.5">
                                                                    <input
                                                                        autoFocus
                                                                        value={editingSubjectName}
                                                                        onChange={(e) => setEditingSubjectName(e.target.value)}
                                                                        onKeyDown={(e) => {
                                                                            if (e.key === "Enter") handleSaveSubjectName(sub.id);
                                                                            if (e.key === "Escape") setEditingSubjectId(null);
                                                                        }}
                                                                        className="flex-1 min-w-0 bg-[var(--bg-input)] border border-[var(--accent-bright)] rounded px-2 py-0.5 text-xs text-[var(--text-main)] focus:outline-none"
                                                                    />
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleSaveSubjectName(sub.id)}
                                                                        className="p-1 rounded bg-[var(--accent)] text-white"
                                                                    >
                                                                        <Check className="w-3 h-3" />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setEditingSubjectId(null)}
                                                                        className="p-1 rounded bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                                                                    >
                                                                        <X className="w-3 h-3" />
                                                                    </button>
                                                                </div>
                                                            );
                                                        }

                                                        return (
                                                            <div
                                                                key={sub.id}
                                                                onClick={() => onSelectSubject(sub.id)}
                                                                className={`group w-full flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl text-[13px] cursor-pointer transition ${isSelected
                                                                    ? "bg-[var(--accent-soft)] text-[var(--text-main)] font-semibold border border-[var(--accent-border)]"
                                                                    : "text-[var(--text-body)] hover:bg-[var(--bg-hover)]"
                                                                    }`}
                                                            >
                                                                <span className="flex items-center gap-2 min-w-0">
                                                                    <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
                                                                    <span className="truncate">{sub.name}</span>
                                                                </span>

                                                                <div className="flex items-center gap-1 shrink-0">
                                                                    <span className={`text-[11px] font-semibold ${pctColor}`}>
                                                                        {sub.progressPercent}%
                                                                    </span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            setEditingSubjectId(sub.id);
                                                                            setEditingSubjectName(sub.name);
                                                                        }}
                                                                        className="opacity-70 lg:opacity-0 lg:group-hover:opacity-100 p-0.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-subtle)] hover:text-[var(--text-main)] transition"
                                                                    >
                                                                        <Pencil className="w-3 h-3" />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            requestDeleteSubject(sub);
                                                                        }}
                                                                        className="opacity-70 lg:opacity-0 lg:group-hover:opacity-100 p-0.5 rounded hover:bg-red-500/15 text-[var(--text-subtle)] hover:text-red-500 transition"
                                                                    >
                                                                        <Trash2 className="w-3.5 h-3.5" />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        );
                                                    })
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>

            <div className="p-3 border-t border-[var(--border-main)]">
                <button
                    type="button"
                    onClick={() => {
                        setSemesterName("");
                        setSemesterError("");
                        setShowAddSemester(true);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-[13px] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-hover)] transition"
                >
                    <Plus className="w-4 h-4 text-[var(--accent-bright)]" />
                    <span>Thêm học kỳ</span>
                </button>
            </div>

            {showAddSemester && (
                <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-[60]">
                    <form
                        onSubmit={handleAddSemester}
                        className="bg-[var(--bg-card)] border border-[var(--border-input)] rounded-2xl p-5 sm:p-6 w-full max-w-sm space-y-4 shadow-2xl"
                    >
                        <h3 className="font-bold text-lg text-[var(--text-main)]">Thêm học kỳ mới</h3>
                        <div>
                            <label className="text-[13px] text-[var(--text-muted)]">Tên học kỳ *</label>
                            <input
                                autoFocus
                                placeholder="VD: Học kỳ 1 (2026-2027)"
                                value={semesterName}
                                onChange={(e) => {
                                    setSemesterName(e.target.value);
                                    setSemesterError("");
                                }}
                                className="w-full bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-main)] mt-1"
                            />
                            {semesterError && (
                                <p className="text-xs text-red-500 mt-1.5 flex items-center gap-1">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    <span>{semesterError}</span>
                                </p>
                            )}
                        </div>
                        <div className="flex justify-end gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowAddSemester(false)}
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
        </>
    );
}


