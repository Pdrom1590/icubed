// File: app/components/studyflow/layout/ProfileOnboardingModal.tsx
"use client";
import { useState } from "react";
import { AlertTriangle, UserRound, X } from "lucide-react";
function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
import { DashboardData } from "../shared/types";
import { ModalBackdrop } from "../shared/FeedbackUI";

type Props = {
  user: DashboardData["user"];
  isOnboarding?: boolean;
  onClose: () => void;
  onSuccess: (msg: string) => void;
};

const GENDER_OPTIONS: { value: "MALE" | "FEMALE" | "OTHER"; label: string }[] = [
  { value: "MALE", label: "Nam" },
  { value: "FEMALE", label: "Nữ" },
  { value: "OTHER", label: "Khác" },
];

export default function ProfileOnboardingModal({
  user,
  isOnboarding = false,
  onClose,
  onSuccess,
}: Props) {
  const [fullName, setFullName] = useState(user.fullName || "");
  const [gender, setGender] = useState<"" | "MALE" | "FEMALE" | "OTHER">(
    user.gender || ""
  );
  const [birthDate, setBirthDate] = useState(user.birthDate || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const todayMax = getLocalDateKey();

  async function handleSkip() {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skipPrompt: true }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return setError(err.error || "Không thể bỏ qua lúc này.");
      }
      onSuccess("Bạn có thể bổ sung thông tin cá nhân sau trong menu tài khoản.");
    } catch {
      setError("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const trimmedName = fullName.trim().replace(/\s+/g, " ");
    if (!trimmedName) {
      return setError("Vui lòng nhập họ và tên.");
    }
    if (trimmedName.length > 100) {
      return setError("Họ và tên tối đa 100 ký tự.");
    }

    setBusy(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: trimmedName,
          gender: gender || null,
          birthDate: birthDate || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return setError(err.error || "Không thể lưu thông tin cá nhân.");
      }
      onSuccess("Đã cập nhật thông tin cá nhân.");
    } catch {
      setError("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalBackdrop onClose={() => !busy && onClose()} zIndexClass="z-[60]">
      <form
        onSubmit={handleSubmit}
        className="bg-[var(--bg-card)] border border-[var(--border-input)] rounded-2xl p-5 sm:p-6 w-full max-w-md space-y-4 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center shrink-0">
              <UserRound className="w-4 h-4 text-[var(--accent-bright)]" />
            </div>
            <div>
              <h3 className="font-bold text-base text-[var(--text-main)]">
                {isOnboarding ? "Hoàn thiện thông tin" : "Thông tin cá nhân"}
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                {isOnboarding
                  ? "Kiểm tra họ tên và cập nhật thông tin cá nhân (có thể bỏ qua)."
                  : user.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/40 text-xs text-red-500 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label className="text-xs text-[var(--text-muted)]">
            Họ và tên <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            maxLength={100}
            placeholder="VD: Nguyễn Văn A"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-main)] mt-1"
          />
        </div>

        <div>
          <label className="text-xs text-[var(--text-muted)] block mb-1.5">
            Giới tính
          </label>
          <div className="grid grid-cols-3 gap-2">
            {GENDER_OPTIONS.map((opt) => {
              const active = gender === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setGender(active ? "" : opt.value)}
                  className={`py-2 rounded-xl border text-xs font-medium transition ${
                    active
                      ? "bg-[var(--accent-soft)] border-[var(--accent-bright)] text-[var(--accent-text)]"
                      : "bg-[var(--bg-input)] border-[var(--border-input)] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-xs text-[var(--text-muted)]">
            Ngày tháng năm sinh
          </label>
          <input
            type="date"
            min="1900-01-01"
            max={todayMax}
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            className="w-full bg-[var(--bg-input)] border border-[var(--border-input)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-main)] mt-1"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          {isOnboarding ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleSkip}
              className="px-4 py-2 rounded-xl text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
            >
              Skip
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="px-4 py-2 text-[13px] text-[var(--text-muted)] hover:text-[var(--text-main)] disabled:opacity-50"
            >
              Đóng
            </button>
          )}
          <button
            type="submit"
            disabled={busy}
            className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white px-4 py-2 rounded-xl text-[13px] font-semibold disabled:opacity-60"
          >
            {busy ? "Đang lưu..." : "Lưu thông tin"}
          </button>
        </div>
      </form>
    </ModalBackdrop>
  );
}



