// File: app/login/page.tsx
"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Box, Loader2, LogIn } from "lucide-react";
import PasswordInput from "@/app/components/ui/PasswordInput";
import { validateEmail } from "@/app/lib/validators";

function isValidPhoneInput(raw: string): boolean {
  const cleaned = raw.trim().replace(/[\s.\-()]/g, "");
  if (!cleaned) return false;
  let normalized = cleaned;
  if (normalized.startsWith("+84")) {
    const rest = normalized.slice(3);
    normalized = rest.startsWith("0") ? rest : `0${rest}`;
  } else if (normalized.startsWith("84") && normalized.length >= 10 && normalized.length <= 12) {
    normalized = `0${normalized.slice(2)}`;
  }
  return /^\+?\d{9,15}$/.test(normalized);
}

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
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

    const cleanId = identifier.trim();
    const errs: Record<string, string> = {};
    if (!cleanId) {
      errs.identifier = "Vui lòng nhập email hoặc số điện thoại.";
    } else if (cleanId.includes("@")) {
      if (!validateEmail(cleanId)) errs.identifier = "Email không đúng định dạng.";
    } else if (!isValidPhoneInput(cleanId)) {
      errs.identifier = "Số điện thoại không đúng định dạng (9–15 chữ số).";
    }

    if (!password) errs.password = "Vui lòng nhập mật khẩu.";
    else if (password.length > 128) errs.password = "Mật khẩu không được vượt quá 128 ký tự.";

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: cleanId, password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg =
          typeof data?.error === "string" && data.error.trim()
            ? data.error.trim()
            : "Đăng nhập thất bại. Vui lòng thử lại.";
        setError(msg);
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
            Đăng nhập ICUBED
          </h1>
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
            <label htmlFor="login-id" className="block text-xs font-semibold text-[var(--text-body)]">
              Email
            </label>
            <input
              id="login-id"
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={(e) => { setIdentifier(e.target.value); clearErr("identifier"); }}
              placeholder="abc@gmail.com"
              className={inputCls("identifier")}
            />
            {fieldErrors.identifier && <p className="text-xs text-red-400">{fieldErrors.identifier}</p>}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-xs font-semibold text-[var(--text-body)]">
                Mật khẩu
              </label>
            </div>
            <PasswordInput
              id="login-password"
              value={password}
              onChange={(val) => { setPassword(val); clearErr("password"); }}
              placeholder="Nhập mật khẩu"
              autoComplete="current-password"
            />
            {fieldErrors.password && <p className="text-xs text-red-400">{fieldErrors.password}</p>}
          </div>
          <div className="flex items-center">
            <Link
              href="/forgot-password"
              className="ml-auto text-xs font-medium text-[var(--accent-bright)] hover:underline"
            >
              Quên mật khẩu?
            </Link>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold transition disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang đăng nhập...</span>
              </>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>Đăng nhập</span>
              </>
            )}
          </button>
        </form>

        <p className="text-center text-xs text-[var(--text-muted)]">
          Chưa có tài khoản?{" "}
          <Link href="/register" className="font-semibold text-[var(--accent-bright)] hover:underline">
            Đăng ký
          </Link>
        </p>
      </div>
    </div>
  );
}


