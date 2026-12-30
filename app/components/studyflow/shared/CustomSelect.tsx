// File: app/components/studyflow/shared/CustomSelect.tsx
"use client";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export type SelectOption = {
    value: string;
    label: string;
};

type Props = {
    value: string;
    onChange: (val: string) => void;
    options: SelectOption[];
    placeholder?: string;
    className?: string;
    buttonClassName?: string;
    menuPlacement?: "bottom" | "top";
    onBeforeOpen?: () => void;
    preserveFocus?: boolean;
    disabled?: boolean;
};

export default function CustomSelect({
    value,
    onChange,
    options,
    placeholder = "-- Chọn --",
    className = "",
    buttonClassName = "",
    menuPlacement = "bottom",
    onBeforeOpen,
    preserveFocus = false,
    disabled = false,
}: Props) {
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!open) return;
        const handleOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", handleOutside);
        document.addEventListener("keydown", handleEsc, true);
        return () => {
            document.removeEventListener("mousedown", handleOutside);
            document.removeEventListener("keydown", handleEsc, true);
        };
    }, [open]);

    const selected = options.find((o) => o.value === value);

    return (
        <div ref={containerRef} className={`relative ${className}`}>
            <button
                type="button"
                disabled={disabled}
                onMouseDown={(e) => {
                    if (preserveFocus) e.preventDefault();
                    if (!open && !disabled) onBeforeOpen?.();
                }}
                onClick={() => !disabled && setOpen((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-2 bg-[var(--bg-input)] border rounded-xl px-3.5 py-2 text-sm text-left transition ${disabled
                    ? "opacity-50 cursor-not-allowed border-[var(--border-main)] text-[var(--text-subtle)]"
                    : open
                        ? "border-[var(--accent-bright)] ring-2 ring-[var(--accent-soft)] text-[var(--text-main)]"
                        : "border-[var(--border-input)] hover:border-[var(--accent-border)] text-[var(--text-main)]"
                    } ${buttonClassName}`}
            >
                <span
                    className={`truncate ${selected ? "text-[var(--text-main)]" : "text-[var(--text-subtle)]"
                        }`}
                >
                    {selected ? selected.label : placeholder}
                </span>
                <ChevronDown
                    className={`w-4 h-4 text-[var(--accent-bright)] shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""
                        }`}
                />
            </button>

            {open && !disabled && (
                <div
                    className={`absolute left-0 right-0 min-w-[160px] z-50 bg-[var(--bg-card)] border border-[var(--accent-border)] rounded-xl shadow-2xl py-1.5 max-h-56 overflow-y-auto ${menuPlacement === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5"
                        }`}
                >
                    {options.length === 0 ? (
                        <div className="px-3.5 py-2 text-xs text-[var(--text-subtle)]">
                            Không có lựa chọn
                        </div>
                    ) : (
                        options.map((opt) => {
                            const isSelected = opt.value === value;
                            return (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onMouseDown={(e) => {
                                        if (preserveFocus) e.preventDefault();
                                    }}
                                    onClick={() => {
                                        onChange(opt.value);
                                        setOpen(false);
                                    }}
                                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2 text-sm text-left transition ${isSelected
                                        ? "bg-[var(--accent-soft)] text-[var(--accent-text)] font-medium"
                                        : "text-[var(--text-body)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-main)]"
                                        }`}
                                >
                                    <span className="truncate">{opt.label}</span>
                                    {isSelected && (
                                        <Check className="w-4 h-4 text-[var(--accent-bright)] shrink-0" />
                                    )}
                                </button>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );
}


