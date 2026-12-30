// File: app/register/page.tsx
"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Box, Loader2, UserPlus } from "lucide-react";
import PasswordInput from "@/app/components/ui/PasswordInput";
import { isNonEmptyString, validateEmail, validatePassword } from "@/app/lib/validators";

const STRICT_EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const SKIP_KEYS = /^(stack|ok|success|status|statusCode|type|path|code|validation|origin|expected|received)$/i;

function extractError(data: unknown, rawText: string, status: number): string {
    const found: string[] = [];
    const walk = (v: unknown, depth = 0) => {
        if (depth > 4 || v == null) return;
        if (typeof v === "string" && v.trim()) found.push(v.trim());
        else if (Array.isArray(v)) v.forEach((x) => walk(x, depth + 1));
        else if (typeof v === "object") {
            const obj = v as Record<string, unknown>;
            if (depth > 0 && typeof obj.message === "string" && obj.message.trim()) {
                found.push(obj.message.trim());
                return;
            }
            for (const [k, val] of Object.entries(obj)) {
                if (!SKIP_KEYS.test(k)) walk(val, depth + 1);
            }
        }
    };
    walk(data);
    if (found.length) return [...new Set(found)].join(" • ");
    const t = rawText.trim();
    if (t && !t.startsWith("<")) return `Đăng ký thất bại (${status}): ${t.slice(0, 160)}`;
    return "Đăng ký thất bại. Vui lòng thử lại.";
}

export default function RegisterPage() {
    const router = useRouter();
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const clearErr = (k: string) => {
        if (fieldErrors[k]) setFieldErrors((p) => ({ ...p, [k]: "" }));
        if (error) setError("");
    };

    async function handleSubmit(e: FormEvent) {
        e.preventDefault();
        setError("");

        const cleanEmail = email.trim().toLowerCase();
        const errs: Record<string, string> = {};
        if (!isNonEmptyString(fullName, 100)) errs.fullName = "Vui lòng nhập họ và tên (tối đa 100 ký tự).";
        if (!cleanEmail) errs.email = "Vui lòng nhập email.";
        else if (!validateEmail(cleanEmail) || !STRICT_EMAIL_RE.test(cleanEmail)) {
            errs.email = "Email không hợp lệ (không dấu tiếng Việt, cần tên miền như .com, .vn).";
        }
        const passErr = validatePassword(password);
        if (passErr) errs.password = passErr;
        if (!confirmPassword) errs.confirmPassword = "Vui lòng nhập lại mật khẩu.";
        else if (confirmPassword !== password) errs.confirmPassword = "Mật khẩu xác nhận không khớp.";

        setFieldErrors(errs);
        if (Object.keys(errs).length > 0) return;

        setLoading(true);
        try {
            const res = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: fullName.trim(),
                    email: cleanEmail,
                    password,
                }),
            });
            const rawText = await res.text();
            let data: unknown = null;
            try {
                data = rawText ? JSON.parse(rawText) : null;
            } catch {
                data = null;
            }
            if (!res.ok) {
                setError(extractError(data, rawText, res.status));
                setLoading(false);
                return;
            }
            router.push("/");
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
                        <Box className="w-6 h-6 text-[var(--accent-bright)]" />
                    </div>
                    <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-main)]">
                        Tạo tài khoản ICUBED
                    </h1>
                    <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                        Lập kế hoạch theo chương, bấm giờ học và ghi chú cùng một nơi
                    </p>
                </div>

                {errorText && (
                    <div
                        role="alert"
                        className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-xs font-medium text-red-400 break-words"
                    >
                        {errorText}
                    </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="space-y-4">
                    <div className="space-y-1.5">
                        <label htmlFor="reg-name" className="block text-xs font-semibold text-[var(--text-body)]">
                            Họ và tên
                        </label>
                        <input
                            id="reg-name"
                            type="text"
                            autoComplete="name"
                            value={fullName}
                            onChange={(e) => { setFullName(e.target.value); clearErr("fullName"); }}
                            placeholder="Nguyễn Văn A"
                            className={inputCls("fullName")}
                        />
                        {fieldErrors.fullName && <p className="text-xs text-red-400">{fieldErrors.fullName}</p>}
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="reg-email" className="block text-xs font-semibold text-[var(--text-body)]">
                            Email
                        </label>
                        <input
                            id="reg-email"
                            type="email"
                            autoComplete="email"
                            value={email}
                            onChange={(e) => { setEmail(e.target.value); clearErr("email"); }}
                            placeholder="you@example.com"
                            className={inputCls("email")}
                        />
                        {fieldErrors.email && <p className="text-xs text-red-400">{fieldErrors.email}</p>}
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="reg-password" className="block text-xs font-semibold text-[var(--text-body)]">
                            Mật khẩu
                        </label>
                        <PasswordInput
                            id="reg-password"
                            value={password}
                            onChange={(val) => { setPassword(val); clearErr("password"); }}
                            placeholder="Mật khẩu (tối thiểu 6 ký tự)"
                            autoComplete="new-password"
                        />
                        {fieldErrors.password && <p className="text-xs text-red-400">{fieldErrors.password}</p>}
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="reg-confirm" className="block text-xs font-semibold text-[var(--text-body)]">
                            Xác nhận mật khẩu
                        </label>
                        <PasswordInput
                            id="reg-confirm"
                            value={confirmPassword}
                            onChange={(val) => { setConfirmPassword(val); clearErr("confirmPassword"); }}
                            placeholder="Nhập lại mật khẩu"
                            autoComplete="new-password"
                        />
                        {fieldErrors.confirmPassword && <p className="text-xs text-red-400">{fieldErrors.confirmPassword}</p>}
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold transition disabled:opacity-60"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Đang tạo tài khoản...</span>
                            </>
                        ) : (
                            <>
                                <UserPlus className="w-4 h-4" />
                                <span>Đăng ký</span>
                            </>
                        )}
                    </button>
                </form>

                <p className="text-center text-xs text-[var(--text-muted)]">
                    Đã có tài khoản?{" "}
                    <Link href="/login" className="font-semibold text-[var(--accent-bright)] hover:underline">
                        Đăng nhập
                    </Link>
                </p>
            </div>
        </div>
    );
}


