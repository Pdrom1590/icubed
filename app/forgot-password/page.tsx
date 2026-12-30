// File: app/forgot-password/page.tsx
"use client";
import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, KeyRound, Loader2, Mail } from "lucide-react";
import PasswordInput from "@/app/components/ui/PasswordInput";
import { validateEmail, validateOtp, validatePassword } from "@/app/lib/validators";

export default function ForgotPasswordPage() {
    const router = useRouter();
    const [step, setStep] = useState<"REQUEST" | "RESET">("REQUEST");
    const [email, setEmail] = useState("");
    const [code, setCode] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [cooldown, setCooldown] = useState(0);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (cooldown <= 0) return;
        const t = setInterval(() => setCooldown((s) => (s > 0 ? s - 1 : 0)), 1000);
        return () => clearInterval(t);
    }, [cooldown]);

    const clearErr = (k: string) => {
        if (fieldErrors[k]) setFieldErrors((p) => ({ ...p, [k]: "" }));
        if (error) setError("");
    };

    async function sendOtp() {
        setError("");
        setSuccess("");
        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail) {
            setFieldErrors({ email: "Vui lòng nhập email." });
            return;
        }
        if (!validateEmail(cleanEmail)) {
            setFieldErrors({ email: "Email không đúng định dạng." });
            return;
        }

        setFieldErrors({});
        setLoading(true);
        try {
            const res = await fetch("/api/auth/otp/send", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: cleanEmail, type: "RESET_PASSWORD" }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok) {
                if (typeof data?.retryAfter === "number" && data.retryAfter > 0) {
                    setCooldown(data.retryAfter);
                }
                setError(
                    typeof data?.error === "string" && data.error.trim()
                        ? data.error.trim()
                        : "Không thể gửi mã OTP. Vui lòng thử lại."
                );
                setLoading(false);
                return;
            }
            setStep("RESET");
            setCooldown(typeof data?.retryAfter === "number" ? data.retryAfter : 60);
            setSuccess(typeof data?.message === "string" ? data.message : "Đã gửi mã 6 số về email.");
        } catch {
            setError("Lỗi kết nối máy chủ. Vui lòng thử lại.");
        } finally {
            setLoading(false);
        }
    }

    async function handleRequest(e: FormEvent) {
        e.preventDefault();
        await sendOtp();
    }

    async function handleReset(e: FormEvent) {
        e.preventDefault();
        setError("");
        setSuccess("");

        const cleanEmail = email.trim().toLowerCase();
        const cleanCode = code.trim();
        const errs: Record<string, string> = {};

        if (!validateEmail(cleanEmail)) errs.email = "Email không đúng định dạng.";
        const otpErr = validateOtp(cleanCode);
        if (otpErr) errs.code = otpErr;
        const passErr = validatePassword(newPassword);
        if (passErr) errs.newPassword = passErr;
        if (!confirmPassword) errs.confirmPassword = "Vui lòng nhập lại mật khẩu mới.";
        else if (confirmPassword !== newPassword) errs.confirmPassword = "Mật khẩu xác nhận không khớp.";

        setFieldErrors(errs);
        if (Object.keys(errs).length > 0) return;

        setLoading(true);
        try {
            const res = await fetch("/api/auth/otp/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: cleanEmail,
                    code: cleanCode,
                    type: "RESET_PASSWORD",
                    newPassword,
                    confirmPassword,
                }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok) {
                setError(
                    typeof data?.error === "string" && data.error.trim()
                        ? data.error.trim()
                        : "Không thể đặt lại mật khẩu. Vui lòng thử lại."
                );
                setLoading(false);
                return;
            }
            router.push(typeof data?.redirectTo === "string" ? data.redirectTo : "/");
            router.refresh();
        } catch {
            setError("Lỗi kết nối máy chủ. Vui lòng thử lại.");
            setLoading(false);
        }
    }

    const errorText = typeof error === "string" ? error.trim() : "";
    const inputCls = (k: string) =>
        `w-full bg-[var(--bg-input)] border ${fieldErrors[k] ? "border-red-500" : "border-[var(--border-input)] focus:border-[var(--accent-bright)]"
        } rounded-xl px-3.5 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-subtle)] focus:outline-none transition`;

    return (
        <div className="min-h-dvh bg-[var(--bg-main)] text-[var(--text-main)] flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[var(--bg-card)] border border-[var(--border-card)] rounded-3xl shadow-xl p-6 sm:p-8 space-y-6">
                <div className="flex flex-col items-center text-center space-y-2">
                    <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center">
                        <KeyRound className="w-6 h-6 text-[var(--accent-bright)]" />
                    </div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-main)]">
                        Quên mật khẩu
                    </h1>
                    <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                        {step === "REQUEST"
                            ? "Nhập email đã đăng ký để nhận mã OTP 6 chữ số"
                            : `Nhập mã OTP đã gửi tới ${email.trim().toLowerCase()}`}
                    </p>
                </div>

                {errorText && (
                    <div role="alert" className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-xs font-medium text-red-400 break-words">
                        {errorText}
                    </div>
                )}

                {success && (
                    <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs font-medium text-emerald-400 break-words">
                        {success}
                    </div>
                )}

                {step === "REQUEST" ? (
                    <form onSubmit={handleRequest} noValidate className="space-y-4">
                        <div className="space-y-1.5">
                            <label htmlFor="fp-email" className="block text-xs font-semibold text-[var(--text-body)]">
                                Email
                            </label>
                            <input
                                id="fp-email"
                                type="email"
                                autoComplete="email"
                                value={email}
                                onChange={(e) => { setEmail(e.target.value); clearErr("email"); }}
                                placeholder="you@example.com"
                                className={inputCls("email")}
                            />
                            {fieldErrors.email && <p className="text-xs text-red-400">{fieldErrors.email}</p>}
                        </div>

                        <button
                            type="submit"
                            disabled={loading || cooldown > 0}
                            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold transition disabled:opacity-60"
                        >
                            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                            <span>{cooldown > 0 ? `Gửi lại sau ${cooldown}s` : "Gửi mã OTP"}</span>
                        </button>
                    </form>
                ) : (
                    <form onSubmit={handleReset} noValidate className="space-y-4">
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <label htmlFor="fp-code" className="block text-xs font-semibold text-[var(--text-body)]">
                                    Mã OTP (6 chữ số)
                                </label>
                                <button
                                    type="button"
                                    disabled={loading || cooldown > 0}
                                    onClick={sendOtp}
                                    className="text-xs font-medium text-[var(--accent-bright)] hover:underline disabled:opacity-50"
                                >
                                    {cooldown > 0 ? `Gửi lại (${cooldown}s)` : "Gửi lại mã"}
                                </button>
                            </div>
                            <input
                                id="fp-code"
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                value={code}
                                onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); clearErr("code"); }}
                                placeholder="123456"
                                className={`${inputCls("code")} tracking-widest`}
                            />
                            {fieldErrors.code && <p className="text-xs text-red-400">{fieldErrors.code}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="fp-pass" className="block text-xs font-semibold text-[var(--text-body)]">
                                Mật khẩu mới
                            </label>
                            <PasswordInput
                                id="fp-pass"
                                value={newPassword}
                                onChange={(val) => { setNewPassword(val); clearErr("newPassword"); }}
                                placeholder="Tối thiểu 6 ký tự"
                                autoComplete="new-password"
                            />
                            {fieldErrors.newPassword && <p className="text-xs text-red-400">{fieldErrors.newPassword}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="fp-confirm" className="block text-xs font-semibold text-[var(--text-body)]">
                                Xác nhận mật khẩu mới
                            </label>
                            <PasswordInput
                                id="fp-confirm"
                                value={confirmPassword}
                                onChange={(val) => { setConfirmPassword(val); clearErr("confirmPassword"); }}
                                placeholder="Nhập lại mật khẩu mới"
                                autoComplete="new-password"
                            />
                            {fieldErrors.confirmPassword && <p className="text-xs text-red-400">{fieldErrors.confirmPassword}</p>}
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold transition disabled:opacity-60"
                        >
                            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                            <span>{loading ? "Đang cập nhật..." : "Đặt lại mật khẩu"}</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => { setStep("REQUEST"); setError(""); setSuccess(""); setFieldErrors({}); }}
                            className="w-full text-xs text-[var(--text-muted)] hover:underline"
                        >
                            Đổi email khác
                        </button>
                    </form>
                )}

                <p className="text-center text-xs text-[var(--text-muted)]">
                    <Link href="/login" className="inline-flex items-center gap-1 font-semibold text-[var(--accent-bright)] hover:underline">
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Quay lại đăng nhập
                    </Link>
                </p>
            </div>
        </div>
    );
}


