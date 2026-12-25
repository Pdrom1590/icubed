// File: app/components/studyflow/planning/SubjectModal.tsx
"use client";
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import {
    DAY_OF_WEEK_OPTIONS,
    DayOfWeekCode,
    ScheduleItem,
    SubjectItem,
} from "../shared/types";
import { formatDayLabel, isPositiveInteger, normalizeText } from "../shared/utils";
import CustomSelect from "../shared/CustomSelect";

type Props = {
    mode: "CREATE" | "EDIT";
    semesters: { id: number; name: string }[];
    presetSemesterId?: string;
    editingSubject?: SubjectItem | null;
    onClose: () => void;
    onSuccess: (msg: string, createdId?: number) => void;
};

function calcDaysUntil(dateStr: string): number {
    if (!dateStr) return 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(target.getTime())) return 0;
    return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export default function SubjectModal({
    mode,
    semesters: initialSemesters,
    presetSemesterId,
    editingSubject,
    onClose,
    onSuccess,
}: Props) {
    const isEdit = mode === "EDIT" && Boolean(editingSubject);
    const today = new Date();
    const defaultStart = today.toISOString().slice(0, 10);
    const future = new Date(today);
    future.setMonth(future.getMonth() + 3);
    const defaultEnd = future.toISOString().slice(0, 10);

    const [semesters, setSemesters] = useState(initialSemesters);
    const [subSemesterId, setSubSemesterId] = useState(
        isEdit
            ? editingSubject?.semesterId?.toString() || ""
            : presetSemesterId ?? initialSemesters[0]?.id?.toString() ?? ""
    );
    const [showInlineAdd, setShowInlineAdd] = useState(
        !isEdit && initialSemesters.length === 0
    );
    const [inlineSemesterName, setInlineSemesterName] = useState("");

    const [name, setName] = useState(isEdit ? editingSubject?.name || "" : "");
    const [credits, setCredits] = useState(
        isEdit ? editingSubject?.credits.toString() || "3" : "3"
    );
    const [totalChapters, setTotalChapters] = useState(
        isEdit ? editingSubject?.totalChapters.toString() || "4" : "4"
    );
    const [teacherName, setTeacherName] = useState(
        isEdit ? editingSubject?.teacherName || "" : ""
    );
    const [startDate, setStartDate] = useState(
        isEdit ? editingSubject?.startDate || "" : defaultStart
    );
    const [endDate, setEndDate] = useState(
        isEdit ? editingSubject?.endDate || "" : defaultEnd
    );
    const [processWeight, setProcessWeight] = useState(
        isEdit && editingSubject?.processWeight != null
            ? editingSubject.processWeight.toString()
            : ""
    );
    const [practiceWeight, setPracticeWeight] = useState(
        isEdit && editingSubject?.practiceWeight != null
            ? editingSubject.practiceWeight.toString()
            : ""
    );
    const [midtermWeight, setMidtermWeight] = useState(
        isEdit && editingSubject?.midtermWeight != null
            ? editingSubject.midtermWeight.toString()
            : ""
    );
    const [finalWeight, setFinalWeight] = useState(
        isEdit && editingSubject?.finalWeight != null
            ? editingSubject.finalWeight.toString()
            : ""
    );
    const [schedules, setSchedules] = useState<ScheduleItem[]>(
        isEdit && editingSubject?.schedules
            ? editingSubject.schedules.map((sc) => ({
                id: sc.id,
                dayOfWeek: sc.dayOfWeek,
                startTime: sc.startTime,
                endTime: sc.endTime,
            }))
            : []
    );
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    const originalEndDate = isEdit ? editingSubject?.endDate || "" : "";
    const weightValues = [processWeight, practiceWeight, midtermWeight, finalWeight];
    const hasAnyWeight = weightValues.some((v) => v.trim() !== "");
    const totalWeightSum = weightValues.reduce((sum, v) => {
        const n = Number(v);
        return sum + (v.trim() !== "" && !Number.isNaN(n) ? n : 0);
    }, 0);

    async function handleCreateSemesterInline() {
        const trimmed = inlineSemesterName.trim();
        if (!trimmed) return setError("Vui lòng nhập tên học kỳ mới.");
        if (semesters.some((s) => normalizeText(s.name) === normalizeText(trimmed))) {
            return setError(`Học kỳ "${trimmed}" đã tồn tại.`);
        }

        const res = await fetch("/api/semesters", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: trimmed }),
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            return setError(err.error || "Không thể tạo học kỳ mới.");
        }
        const created: { id: number; name: string } = await res.json();
        setSemesters((prev) => [...prev, created]);
        setSubSemesterId(created.id.toString());
        setInlineSemesterName("");
        setShowInlineAdd(false);
        setError("");
    }

    function toggleDay(day: DayOfWeekCode) {
        setSchedules((prev) =>
            prev.some((s) => s.dayOfWeek === day)
                ? prev.filter((s) => s.dayOfWeek !== day)
                : [...prev, { dayOfWeek: day, startTime: "07:30", endTime: "09:30" }].sort(
                    (a, b) => a.dayOfWeek - b.dayOfWeek
                )
        );
    }

    function updateTime(day: DayOfWeekCode, field: "startTime" | "endTime", val: string) {
        setSchedules((prev) =>
            prev.map((s) => (s.dayOfWeek === day ? { ...s, [field]: val } : s))
        );
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError("");

        const trimmedName = name.trim();
        if (!trimmedName) return setError("Tên môn học là trường bắt buộc.");
        if (!subSemesterId) return setError("Vui lòng chọn hoặc tạo học kỳ mới.");
        if (!isPositiveInteger(credits)) {
            return setError("Số tín chỉ phải là số nguyên dương (> 0).");
        }
        if (!isEdit && !isPositiveInteger(totalChapters)) {
            return setError("Số chương phải là số nguyên dương (> 0).");
        }
        if (!startDate || !endDate) {
            return setError("Ngày bắt đầu và ngày kết thúc là bắt buộc.");
        }
        if (startDate >= endDate) {
            return setError("Ngày bắt đầu phải nhỏ hơn ngày kết thúc.");
        }

        for (const sc of schedules) {
            if (!sc.startTime || !sc.endTime) {
                return setError(`Vui lòng nhập đầy đủ giờ học cho ${formatDayLabel(sc.dayOfWeek)}.`);
            }
            if (sc.startTime >= sc.endTime) {
                return setError(
                    `Giờ bắt đầu phải nhỏ hơn giờ kết thúc (${formatDayLabel(sc.dayOfWeek)}).`
                );
            }
        }

        if (hasAnyWeight) {
            for (const v of weightValues) {
                if (v.trim() !== "") {
                    const num = Number(v);
                    if (Number.isNaN(num) || num < 0 || num > 100) {
                        return setError("Mỗi tỷ lệ điểm phải nằm trong khoảng 0% đến 100%.");
                    }
                }
            }
            if (Math.abs(totalWeightSum - 100) > 0.001) {
                return setError(
                    `Tổng tỷ lệ điểm phải bằng đúng 100% (hiện tại là ${totalWeightSum}%).`
                );
            }
        }

        const body = {
            name: trimmedName,
            semesterId: Number(subSemesterId),
            credits: Number(credits),
            totalChapters: Number(totalChapters),
            teacherName: teacherName.trim(),
            startDate,
            endDate,
            processWeight: processWeight.trim() === "" ? null : Number(processWeight),
            practiceWeight: practiceWeight.trim() === "" ? null : Number(practiceWeight),
            midtermWeight: midtermWeight.trim() === "" ? null : Number(midtermWeight),
            finalWeight: finalWeight.trim() === "" ? null : Number(finalWeight),
            schedules: schedules.map((s) => ({
                dayOfWeek: s.dayOfWeek,
                startTime: s.startTime,
                endTime: s.endTime,
            })),
        };

        setSaving(true);
        try {
            if (!isEdit) {
                const res = await fetch("/api/subjects", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(body),
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    return setError(err.error || "Không thể lưu môn học.");
                }
                const created = await res.json();
                onSuccess(
                    `Đã tạo môn "${trimmedName}" và tự động chia ${totalChapters} chương (mỗi chương 2 mục tiêu).`,
                    created.id
                );
            } else if (editingSubject) {
                const res = await fetch("/api/subjects", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ subjectId: editingSubject.id, ...body }),
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    return setError(err.error || "Không thể cập nhật thông tin môn học.");
                }
                const msg =
                    originalEndDate && originalEndDate !== endDate
                        ? `Đã cập nhật môn "${trimmedName}". Hệ thống đã tính lại mốc cảnh báo mới (còn ${calcDaysUntil(endDate)} ngày).`
                        : `Đã cập nhật thông tin môn "${trimmedName}".`;
                onSuccess(msg);
            }
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
            <form
                onSubmit={handleSubmit}
                className="bg-[var(--bg-card)] border border-[var(--border-input)] rounded-2xl p-5 sm:p-6 w-full max-w-lg space-y-4 max-h-[92dvh] overflow-y-auto shadow-2xl"
            >
                <div>
                    <h3 className="font-bold text-lg text-[var(--text-main)]">
                        {isEdit ? "Sửa thông tin môn học" : "Thêm môn học mới"}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        {isEdit
                            ? "Khi đổi ngày kết thúc, hệ thống sẽ tự động tính lại mốc cảnh báo tiến độ."
                            : "Tự động tách từng chương, mỗi chương gồm 2 mục tiêu mặc định: Học lý thuyết & Học thực hành / làm bài tập."}
                    </p>
                </div>

                {error && (
                    <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/40 text-xs text-red-500 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{error}</span>
                    </div>
                )}

                <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                        <label className="text-[13px] text-[var(--text-muted)]">Học kỳ *</label>
                        <button
                            type="button"
                            onClick={() => setShowInlineAdd((p) => !p)}
                            className="text-xs text-[var(--accent-bright)] hover:underline font-medium"
                        >
                            {showInlineAdd ? "Đóng tạo nhanh" : "+ Tạo học kỳ mới"}
                        </button>
                    </div>
                    <CustomSelect
                        value={subSemesterId}
                        onChange={setSubSemesterId}
                        options={semesters.map((s) => ({ value: s.id.toString(), label: s.name }))}
                        placeholder="-- Chọn học kỳ --"
                    />
                    {showInlineAdd && (
                        <div className="flex items-center gap-2 pt-1">
                            <input
                                placeholder="Tên học kỳ mới..."
                                value={inlineSemesterName}
                                onChange={(e) => setInlineSemesterName(e.target.value)}
                                className="flex-1 bg-[var(--bg-input)] border border-[var(--accent-border)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-main)]"
                            />
                            <button
                                type="button"
                                onClick={handleCreateSemesterInline}
                                className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold shrink-0"
                            >
                                Tạo
                            </button>
                        </div>
                    )}
                </div>

                <div>
                    <label className="text-[13px] text-[var(--text-muted)]">Tên môn học *</label>
                    <input
                        placeholder="VD: Cấu trúc dữ liệu và giải thuật"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-main)] mt-1"
                    />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                        <label className="text-[13px] text-[var(--text-muted)]">Số tín chỉ *</label>
                        <input
                            type="number"
                            min={1}
                            step={1}
                            value={credits}
                            onChange={(e) => setCredits(e.target.value)}
                            className="w-full bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3 py-2 text-sm text-[var(--text-main)] mt-1"
                        />
                    </div>
                    {!isEdit && (
                        <div>
                            <label className="text-[13px] text-[var(--text-muted)]">Số chương *</label>
                            <input
                                type="number"
                                min={1}
                                step={1}
                                value={totalChapters}
                                onChange={(e) => setTotalChapters(e.target.value)}
                                className="w-full bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3 py-2 text-sm text-[var(--text-main)] mt-1"
                            />
                        </div>
                    )}
                    <div className={!isEdit ? "col-span-2 sm:col-span-1" : ""}>
                        <label className="text-[13px] text-[var(--text-muted)]">Giảng viên</label>
                        <input
                            placeholder="VD: ThS. Lê Tuấn"
                            value={teacherName}
                            onChange={(e) => setTeacherName(e.target.value)}
                            className="w-full bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3 py-2 text-sm text-[var(--text-main)] mt-1"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="text-[13px] text-[var(--text-muted)]">Ngày bắt đầu *</label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="w-full bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3 py-2 text-sm text-[var(--text-main)] mt-1"
                        />
                    </div>
                    <div>
                        <label className="text-[13px] text-[var(--text-muted)]">Ngày kết thúc *</label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="w-full bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3 py-2 text-sm text-[var(--text-main)] mt-1"
                        />
                    </div>
                </div>

                <div className="space-y-2 p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-card)]">
                    <label className="text-[13px] text-[var(--text-muted)] block">
                        Lịch học (chọn nhiều thứ)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                        {DAY_OF_WEEK_OPTIONS.map((d) => {
                            const selected = schedules.some((s) => s.dayOfWeek === d.code);
                            return (
                                <button
                                    key={d.code}
                                    type="button"
                                    onClick={() => toggleDay(d.code)}
                                    className={`px-3 py-1 rounded-lg text-xs font-semibold border transition ${selected
                                            ? "bg-[var(--accent)] border-[var(--accent-bright)] text-white"
                                            : "bg-[var(--bg-input)] border-[var(--border-input)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                                        }`}
                                >
                                    {d.label}
                                </button>
                            );
                        })}
                    </div>
                    {schedules.length > 0 && (
                        <div className="space-y-2 pt-1.5">
                            {schedules.map((sc) => (
                                <div
                                    key={sc.dayOfWeek}
                                    className="flex items-center gap-2 text-xs text-[var(--text-body)]"
                                >
                                    <span className="w-8 font-bold text-[var(--accent-bright)]">
                                        {formatDayLabel(sc.dayOfWeek)}
                                    </span>
                                    <input
                                        type="time"
                                        value={sc.startTime}
                                        onChange={(e) => updateTime(sc.dayOfWeek, "startTime", e.target.value)}
                                        className="bg-[var(--bg-input)] border border-[var(--border-input)] rounded-lg px-2 py-1 text-[var(--text-main)]"
                                    />
                                    <span>đến</span>
                                    <input
                                        type="time"
                                        value={sc.endTime}
                                        onChange={(e) => updateTime(sc.dayOfWeek, "endTime", e.target.value)}
                                        className="bg-[var(--bg-input)] border border-[var(--border-input)] rounded-lg px-2 py-1 text-[var(--text-main)]"
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="space-y-2 p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-card)]">
                    <div className="flex items-center justify-between gap-2">
                        <label className="text-[13px] text-[var(--text-muted)]">
                            Tỷ lệ điểm (%, bỏ trống nếu không có)
                        </label>
                        <span
                            className={`text-xs font-bold ${!hasAnyWeight
                                    ? "text-[var(--text-subtle)]"
                                    : Math.abs(totalWeightSum - 100) < 0.001
                                        ? "text-emerald-500"
                                        : "text-amber-500"
                                }`}
                        >
                            Tổng: {totalWeightSum}% / 100%
                        </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[
                            { label: "Quá trình", val: processWeight, set: setProcessWeight },
                            { label: "Thực hành", val: practiceWeight, set: setPracticeWeight },
                            { label: "Giữa kỳ", val: midtermWeight, set: setMidtermWeight },
                            { label: "Cuối kỳ", val: finalWeight, set: setFinalWeight },
                        ].map((f) => (
                            <div key={f.label}>
                                <label className="text-[11px] text-[var(--text-subtle)]">{f.label}</label>
                                <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    placeholder="%"
                                    value={f.val}
                                    onChange={(e) => f.set(e.target.value)}
                                    className="w-full bg-[var(--bg-input)] border border-[var(--border-input)] rounded-lg px-2.5 py-1.5 text-sm text-[var(--text-main)] mt-0.5"
                                />
                            </div>
                        ))}
                    </div>
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 text-[13px] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                    >
                        Hủy
                    </button>
                    <button
                        type="submit"
                        disabled={saving}
                        className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white px-4 py-2 rounded-xl text-[13px] font-semibold disabled:opacity-60"
                    >
                        {saving
                            ? "Đang lưu..."
                            : isEdit
                                ? "Lưu"
                                : "Lưu môn và lập kế hoạch"}
                    </button>
                </div>
            </form>
        </div>
    );
}


