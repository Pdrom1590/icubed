// File: app/components/studyflow/logs/LogModal.tsx
"use client";
import { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Clock,
  Paperclip,
  Play,
  Timer,
  X,
} from "lucide-react";
import { MAX_UPLOAD_BYTES } from "@/app/lib/validators";
import {
  ALLOWED_LOG_EXTENSIONS,
  COMPREHENSION_CHOICES,
  ComprehensionLevel,
  MISTAKE_REASONS,
  StudyLogItem,
  SubjectItem,
} from "../shared/types";
import { isPositiveInteger } from "../shared/utils";
import CustomSelect, { SelectOption } from "../shared/CustomSelect";
import { ModalBackdrop } from "../shared/FeedbackUI";
import { formatClockHMS, TimerFinishDraft } from "./StudyTimerBar";

type StartTimerPayload = {
  subjectId: number;
  subjectName: string;
  chapterId: number;
  chapterTitle: string;
  goalId: number;
  goalTitle: string;
  plannedMinutes: number;
  lessonContent?: string;
};

type Props = {
  subjects: SubjectItem[];
  preset?: { subjectId?: number; chapterId?: number; goalId?: number };
  editing?: {
    subjectId: number;
    chapterId: number;
    goalId: number;
    log: StudyLogItem;
  } | null;
  timerDraft?: TimerFinishDraft | null;
  onStartTimer?: (draft: StartTimerPayload) => void;
  onClose: () => void;
  onSuccess: (msg: string) => void;
};

const REASON_OPTIONS: SelectOption[] = [
  { value: "0", label: "Không có lỗi sai" },
  ...MISTAKE_REASONS.map((r) => ({ value: r.value.toString(), label: r.label })),
];

const ACTIVE_LEVEL_STYLES: Record<ComprehensionLevel, string> = {
  1: "bg-emerald-500/15 border-emerald-500 text-emerald-500",
  2: "bg-amber-500/15 border-amber-500 text-amber-500",
  3: "bg-orange-500/15 border-orange-500 text-orange-500",
  4: "bg-rose-500/15 border-rose-500 text-rose-500",
};

export default function LogModal({
  subjects,
  preset,
  editing,
  timerDraft,
  onStartTimer,
  onClose,
  onSuccess,
}: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const isEdit = Boolean(editing);
  const hasTimerDraft = Boolean(timerDraft);

  const initSub =
    subjects.find(
      (s) =>
        s.id === (editing?.subjectId ?? timerDraft?.subjectId ?? preset?.subjectId)
    ) ||
    subjects[0] ||
    null;
  const initChap =
    initSub?.chapters.find(
      (c) =>
        c.id === (editing?.chapterId ?? timerDraft?.chapterId ?? preset?.chapterId)
    ) ||
    initSub?.chapters[0] ||
    null;
  const initGoal =
    initChap?.goals.find(
      (g) => g.id === (editing?.goalId ?? timerDraft?.goalId ?? preset?.goalId)
    ) ||
    initChap?.goals[0] ||
    null;

  const initialTimerSeconds = timerDraft
    ? timerDraft.durationSeconds
    : editing?.log.sessionMode === "TIMER" && (editing.log.durationSeconds ?? 0) > 0
      ? editing.log.durationSeconds!
      : null;

  const [step, setStep] = useState<1 | 2>(hasTimerDraft ? 2 : 1);
  const [useTimerMode, setUseTimerMode] = useState(initialTimerSeconds !== null);
  const [lockedSeconds] = useState<number | null>(initialTimerSeconds);
  const [plannedMinutes] = useState<number | null>(
    timerDraft?.plannedMinutes ?? editing?.log.plannedDurationMinutes ?? null
  );

  const [subjectId, setSubjectId] = useState(initSub?.id.toString() || "");
  const [chapterId, setChapterId] = useState(initChap?.id.toString() || "");
  const [goalId, setGoalId] = useState(initGoal?.id.toString() || "");
  const [duration, setDuration] = useState(
    initialTimerSeconds !== null
      ? Math.max(1, Math.round(initialTimerSeconds / 60)).toString()
      : editing?.log.durationMinutes.toString() || "45"
  );
  const [content, setContent] = useState(
    editing?.log.lessonContent || timerDraft?.lessonContent || ""
  );
  const [level, setLevel] = useState<ComprehensionLevel>(
    editing?.log.comprehensionLevel || 1
  );
  const [reason, setReason] = useState((editing?.log.mistakeReason ?? 0).toString());
  const [note, setNote] = useState(editing?.log.note || "");
  const [fileName, setFileName] = useState<string | null>(editing?.log.fileName || null);
  const [fileUrl, setFileUrl] = useState<string | null>(editing?.log.fileUrl || null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const selectedSub = subjects.find((s) => s.id.toString() === subjectId);
  const selectedChap = selectedSub?.chapters.find((c) => c.id.toString() === chapterId);
  const selectedGoal = selectedChap?.goals.find((g) => g.id.toString() === goalId);

  function handleChangeSubject(nextId: string) {
    setSubjectId(nextId);
    const sub = subjects.find((s) => s.id.toString() === nextId);
    const firstChap = sub?.chapters[0];
    setChapterId(firstChap?.id.toString() || "");
    setGoalId(firstChap?.goals[0]?.id.toString() || "");
  }

  function handleChangeChapter(nextId: string) {
    setChapterId(nextId);
    const chap = selectedSub?.chapters.find((c) => c.id.toString() === nextId);
    setGoalId(chap?.goals[0]?.id.toString() || "");
  }

  function validateStep1(): boolean {
    if (!subjectId) {
      setError("Vui lòng chọn môn học.");
      return false;
    }
    if (!chapterId) {
      setError("Vui lòng chọn chương.");
      return false;
    }
    if (!goalId) {
      setError("Vui lòng chọn mục tiêu.");
      return false;
    }
    if (!useTimerMode && (!isPositiveInteger(duration) || Number(duration) > 1440)) {
      setError("Thời lượng học (phút) phải là số nguyên từ 1 đến 1440.");
      return false;
    }
    return true;
  }

  function handleGoToStep2() {
    setError("");
    if (!validateStep1()) return;
    setStep(2);
  }

  function handleTriggerStartTimer() {
    setError("");
    if (!validateStep1()) return;
    if (!selectedSub || !selectedChap || !selectedGoal) {
      return setError(
        "Vui lòng chọn đầy đủ môn học, chương và mục tiêu trước khi bấm giờ."
      );
    }
    onStartTimer?.({
      subjectId: selectedSub.id,
      subjectName: selectedSub.name,
      chapterId: selectedChap.id,
      chapterTitle: selectedChap.title,
      goalId: selectedGoal.id,
      goalTitle: selectedGoal.title,
      plannedMinutes: Number(duration),
      lessonContent: content.trim() || undefined,
    });
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const dotIdx = file.name.lastIndexOf(".");
    const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : "";
    if (!ALLOWED_LOG_EXTENSIONS.includes(ext)) {
      setError(
        `Định dạng file "${ext || "không rõ"}" không hợp lệ. Chỉ chấp nhận: ${ALLOWED_LOG_EXTENSIONS.join(", ")}`
      );
      e.target.value = "";
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("Dung lượng file không được vượt quá 5MB.");
      e.target.value = "";
      return;
    }
    setError("");
    const reader = new FileReader();
    reader.onload = () => {
      setFileName(file.name);
      setFileUrl(reader.result as string);
    };
    reader.onerror = () => {
      setError("Không thể đọc file đã chọn.");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!isEdit && step === 1) {
      handleGoToStep2();
      return;
    }

    if (!validateStep1()) return;
    if (!content.trim()) {
      return setError("Vui lòng nhập nội dung bài học đã hoàn thành.");
    }

    const body = {
      subjectId: Number(subjectId),
      chapterId: Number(chapterId),
      goalId: Number(goalId),
      sessionMode: useTimerMode ? "TIMER" : "MANUAL",
      plannedDurationMinutes: useTimerMode ? plannedMinutes : null,
      durationSeconds: useTimerMode ? lockedSeconds : null,
      durationMinutes: useTimerMode
        ? Math.round((lockedSeconds ?? 0) / 60)
        : Number(duration),
      lessonContent: content.trim(),
      comprehensionLevel: level,
      mistakeReason: Number(reason) === 0 ? null : Number(reason),
      note: note.trim(),
      fileName,
      fileUrl,
    };

    setSaving(true);
    try {
      const res = await fetch("/api/logs", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isEdit ? { logId: editing!.log.id, ...body } : body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return setError(err.error || "Không thể lưu nhật ký học tập.");
      }
      onSuccess(
        isEdit
          ? "Đã cập nhật nhật ký học tập thành công!"
          : useTimerMode
            ? `Đã lưu buổi học thực tế (${formatClockHMS(lockedSeconds ?? 0)})!`
            : "Đã lưu nhật ký buổi học thành công!"
      );
    } catch {
      setError("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  }

  const durationControl =
    useTimerMode && lockedSeconds !== null ? (
      <div className="p-3.5 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Timer className="w-5 h-5 text-[var(--accent-bright)] shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] text-[var(--text-muted)]">
              Thời gian học thực tế sẽ được lưu
              {plannedMinutes ? ` (mục tiêu ${plannedMinutes} phút)` : ""}
            </p>
            <p className="font-mono text-lg font-extrabold text-[var(--text-main)] tabular-nums">
              {formatClockHMS(lockedSeconds)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setUseTimerMode(false)}
          className="text-xs text-[var(--accent-bright)] hover:underline shrink-0"
        >
          Nhập tay
        </button>
      </div>
    ) : (
      <div>
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <label className="text-[13px] text-[var(--text-muted)] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[var(--accent-bright)]" />
            <span>Thời lượng học (phút) *</span>
          </label>
          <div className="flex items-center gap-1">
            {["25", "45", "60", "90"].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setDuration(m)}
                className={`text-[11px] px-2 py-0.5 rounded-md border transition ${
                  duration === m
                    ? "bg-[var(--accent)] border-[var(--accent-bright)] text-white font-semibold"
                    : "bg-[var(--bg-input)] border-[var(--border-input)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                }`}
              >
                {m}p
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 mt-1.5">
          <input
            type="number"
            min={1}
            max={1440}
            step={1}
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className="flex-1 bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-main)]"
          />
          {lockedSeconds !== null && (
            <button
              type="button"
              onClick={() => setUseTimerMode(true)}
              className="text-xs text-[var(--accent-bright)] hover:underline shrink-0 px-2"
            >
              Dùng lại giờ bấm
            </button>
          )}
        </div>
      </div>
    );

  const step1Fields = (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-[13px] text-[var(--text-muted)]">Môn học *</label>
          <CustomSelect
            value={subjectId}
            onChange={handleChangeSubject}
            options={subjects.map((s) => ({
              value: s.id.toString(),
              label: s.name,
            }))}
            placeholder="-- Chọn môn học --"
            className="mt-1"
          />
        </div>
        <div>
          <label className="text-[13px] text-[var(--text-muted)]">Chương *</label>
          <CustomSelect
            value={chapterId}
            onChange={handleChangeChapter}
            options={(selectedSub?.chapters || []).map((c) => ({
              value: c.id.toString(),
              label: c.title,
            }))}
            placeholder="-- Chọn chương --"
            disabled={!subjectId}
            className="mt-1"
          />
        </div>
      </div>

      <div>
        <label className="text-[13px] text-[var(--text-muted)]">Mục tiêu *</label>
        <CustomSelect
          value={goalId}
          onChange={setGoalId}
          options={(selectedChap?.goals || []).map((g) => ({
            value: g.id.toString(),
            label: g.title,
          }))}
          placeholder="-- Chọn mục tiêu --"
          disabled={!chapterId}
          className="mt-1"
        />
      </div>

      {durationControl}

      {!isEdit && (
        <div>
          <label className="text-[13px] text-[var(--text-muted)]">
            Nội dung dự kiến{" "}
            <span className="text-[11px] text-[var(--text-subtle)]">
              (tùy chọn — có thể điền sau khi học xong)
            </span>
          </label>
          <input
            placeholder="VD: Ôn phần đệ quy và làm 5 bài tập..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-main)] mt-1"
          />
        </div>
      )}
    </>
  );

  const step2Fields = (
    <>
      <div>
        <label className="text-[13px] text-[var(--text-muted)]">
          Nội dung bài học *
        </label>
        <input
          autoFocus={!isEdit}
          maxLength={2000}
          placeholder="VD: Hoàn thành bài tập đệ quy và cây nhị phân..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-main)] mt-1"
        />
      </div>

      <div>
        <label className="text-[13px] text-[var(--text-muted)]">
          Mức hiểu sau buổi học *
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1.5">
          {COMPREHENSION_CHOICES.map((choice) => {
            const active = level === choice.value;
            return (
              <button
                key={choice.value}
                type="button"
                onClick={() => setLevel(choice.value)}
                className={`py-2 px-2.5 rounded-xl border text-xs font-medium text-left transition flex items-center gap-2 ${
                  active
                    ? ACTIVE_LEVEL_STYLES[choice.value]
                    : "bg-[var(--bg-input)] border-[var(--border-input)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                }`}
              >
                <span
                  className={`w-2.5 h-2.5 rounded-sm shrink-0 ${choice.dotClass}`}
                />
                <span>{choice.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="text-[13px] text-[var(--text-muted)]">
          Nguyên nhân lỗi (nếu có)
        </label>
        <CustomSelect
          value={reason}
          onChange={setReason}
          options={REASON_OPTIONS}
          className="mt-1"
        />
      </div>

      <div>
        <label className="text-[13px] text-[var(--text-muted)] block mb-1">
          File đính kèm (.pdf, .doc, .xls, .jpg, .png — tối đa 5MB)
        </label>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-input)] hover:border-[var(--accent-border)] text-xs text-[var(--text-main)] transition"
          >
            <Paperclip className="w-3.5 h-3.5 text-[var(--accent-bright)]" /> Chọn file
          </button>
          {fileName ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-text)] bg-[var(--accent-soft)] border border-[var(--accent-border)] px-2.5 py-1 rounded-lg">
              <span className="truncate max-w-[200px]">{fileName}</span>
              <button
                type="button"
                onClick={() => {
                  setFileName(null);
                  setFileUrl(null);
                }}
                className="hover:text-red-500"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          ) : (
            <span className="text-xs text-[var(--text-subtle)]">Chưa chọn file</span>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.doc,.xls,.jpg,.png"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      <div>
        <label className="text-[13px] text-[var(--text-muted)]">Ghi chú thêm</label>
        <textarea
          maxLength={5000}
          placeholder="Điểm cần lưu ý, mẹo giải nhanh..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="w-full bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-main)] h-20 mt-1"
        />
      </div>
    </>
  );

  return (
    <ModalBackdrop onClose={() => !saving && onClose()}>
      <form
        onSubmit={handleSubmit}
        className="bg-[var(--bg-card)] border border-[var(--border-input)] rounded-2xl p-5 sm:p-6 w-full max-w-lg space-y-4 max-h-[92dvh] overflow-y-auto shadow-2xl"
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-bold text-lg text-[var(--text-main)]">
              {isEdit
                ? "Chỉnh sửa nhật ký học tập"
                : step === 1
                  ? "Lên kế hoạch buổi học"
                  : hasTimerDraft
                    ? "Tổng kết buổi học vừa bấm giờ"
                    : "Đánh giá sau buổi học"}
            </h3>
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-hover)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!isEdit && (
            <div className="flex items-center gap-2 text-xs">
              <span
                className={`px-2.5 py-1 rounded-lg font-medium transition ${
                  step === 1
                    ? "bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]"
                    : "text-[var(--text-subtle)]"
                }`}
              >
                1. Thiết lập
              </span>
              <span className="text-[var(--text-subtle)]">→</span>
              <span
                className={`px-2.5 py-1 rounded-lg font-medium transition ${
                  step === 2
                    ? "bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]"
                    : "text-[var(--text-subtle)]"
                }`}
              >
                2. Tổng kết
              </span>
            </div>
          )}
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/40 text-xs text-red-500 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {isEdit ? (
          <>
            {step1Fields}
            {step2Fields}
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={saving}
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
                {saving ? "Đang lưu..." : "Lưu"}
              </button>
            </div>
          </>
        ) : step === 1 ? (
          <>
            {step1Fields}
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2 text-[13px] text-[var(--text-muted)] hover:text-[var(--text-main)]"
              >
                Hủy
              </button>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2">
                {hasTimerDraft ? (
                  <button
                    type="button"
                    onClick={handleGoToStep2}
                    className="inline-flex items-center justify-center gap-1.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white px-4 py-2 rounded-xl text-[13px] font-semibold transition"
                  >
                    <span>Tiếp tục tổng kết</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleGoToStep2}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-input)] hover:border-[var(--accent-border)] bg-[var(--bg-input)] text-[var(--text-main)] text-[13px] font-medium transition"
                    >
                      <span>Đã học xong? Ghi ngay</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[var(--accent-bright)]" />
                    </button>
                    {onStartTimer && (
                      <button
                        type="button"
                        onClick={handleTriggerStartTimer}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-semibold transition"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Bắt đầu bấm giờ</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-main)] space-y-2">
              <div className="flex items-start justify-between gap-2 text-xs">
                <p className="text-[var(--text-main)] font-medium leading-relaxed min-w-0">
                  {selectedSub?.name || "—"} • {selectedChap?.title || "—"} •{" "}
                  <span className="text-[var(--accent-text)]">
                    {selectedGoal?.title || "—"}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setStep(1);
                  }}
                  className="text-[var(--accent-bright)] hover:underline shrink-0"
                >
                  Sửa
                </button>
              </div>

              {useTimerMode && lockedSeconds !== null ? (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-main)]">
                  <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                    <Timer className="w-3.5 h-3.5 text-[var(--accent-bright)]" />
                    Thực tế:
                    <b className="font-mono text-sm text-[var(--text-main)] tabular-nums">
                      {formatClockHMS(lockedSeconds)}
                    </b>
                    {plannedMinutes ? (
                      <span className="text-[11px] text-[var(--text-subtle)]">
                        / mục tiêu {plannedMinutes}p
                      </span>
                    ) : null}
                  </span>
                  <button
                    type="button"
                    onClick={() => setUseTimerMode(false)}
                    className="text-[11px] text-[var(--accent-bright)] hover:underline shrink-0"
                  >
                    Nhập tay
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-main)] text-xs text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[var(--accent-bright)]" />
                    Thời lượng: <b className="text-[var(--text-main)]">{duration} phút</b>
                  </span>
                  {lockedSeconds !== null && (
                    <button
                      type="button"
                      onClick={() => setUseTimerMode(true)}
                      className="text-[11px] text-[var(--accent-bright)] hover:underline shrink-0"
                    >
                      Dùng lại giờ bấm
                    </button>
                  )}
                </div>
              )}
            </div>

            {step2Fields}

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setError("");
                  setStep(1);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Quay lại</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={onClose}
                  className="px-3.5 py-2 text-[13px] text-[var(--text-muted)] hover:text-[var(--text-main)] disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white px-4 py-2 rounded-xl text-[13px] font-semibold disabled:opacity-60"
                >
                  {saving ? "Đang lưu..." : "Lưu nhật ký"}
                </button>
              </div>
            </div>
          </>
        )}
      </form>
    </ModalBackdrop>
  );
}



