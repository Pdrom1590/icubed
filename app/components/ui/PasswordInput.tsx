// File: app/components/ui/PasswordInput.tsx
"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

type Props = {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    autoComplete?: "current-password" | "new-password";
    required?: boolean;
    disabled?: boolean;
    id?: string;
};

export default function PasswordInput({
    value,
    onChange,
    placeholder = "Mật khẩu",
    autoComplete = "current-password",
    required = true,
    disabled = false,
    id,
}: Props) {
    const [show, setShow] = useState(false);

    return (
        <div className="relative w-full">
            <input
                id={id}
                type={show ? "text" : "password"}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                autoComplete={autoComplete}
                required={required}
                disabled={disabled}
                className="w-full bg-[var(--bg-input)] border border-[var(--border-input)] focus:border-[var(--accent-bright)] rounded-xl px-3.5 py-2.5 pr-10 text-sm text-[var(--text-main)] placeholder:text-[var(--text-subtle)] focus:outline-none transition disabled:opacity-60"
            />
            <button
                type="button"
                tabIndex={-1}
                disabled={disabled}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setShow((prev) => !prev)}
                title={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] hover:text-[var(--text-main)] transition disabled:opacity-50"
            >
                {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
        </div>
    );
}


