// File: app/components/studyflow/shared/FeedbackUI.tsx
"use client";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import { ConfirmDialogState, ToastState } from "./types";

const modalStack: symbol[] = [];

export function ModalBackdrop({
    onClose,
    zIndexClass = "z-50",
    children,
}: {
    onClose: () => void;
    zIndexClass?: string;
    children: React.ReactNode;
}) {
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    useEffect(() => {
        const token = Symbol("modal");
        modalStack.push(token);


        const onKeyDown = (e: KeyboardEvent) => {
            if (
                e.key === "Escape" &&
                !e.defaultPrevented &&
                modalStack[modalStack.length - 1] === token
            ) {
                e.preventDefault();
                onCloseRef.current();
            }
        };

        document.addEventListener("keydown", onKeyDown);
        return () => {
            const idx = modalStack.lastIndexOf(token);
            if (idx >= 0) modalStack.splice(idx, 1);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, []);

    return (
        <div
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onCloseRef.current();
            }}
            className={`fixed inset-0 bg-black/70 flex items-center justify-center p-4 ${zIndexClass}`}
        >
            {children}
        </div>
    );
}

export function ToastBanner({
    toast,
    onClose,
}: {
    toast: ToastState;
    onClose: () => void;
}) {
    if (!toast) return null;

    const toneClass =
        toast.type === "success"
            ? "bg-emerald-950/95 border-emerald-500/70 text-emerald-100"
            : toast.type === "warning"
                ? "bg-amber-950/95 border-amber-500/70 text-amber-100"
                : "bg-red-950/95 border-red-500/70 text-red-100";

    return (
        <div
            className={`fixed top-16 left-1/2 -translate-x-1/2 z-[80] max-w-[92vw] sm:max-w-md px-4 py-2.5 rounded-xl border shadow-2xl flex items-center gap-2.5 text-sm font-medium ${toneClass}`}
        >
            {toast.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            ) : (
                <AlertTriangle
                    className={`w-4 h-4 shrink-0 ${toast.type === "warning" ? "text-amber-400" : "text-red-400"
                        }`}
                />
            )}
            <span>{toast.message}</span>
            <button
                type="button"
                onClick={onClose}
                className="ml-1 opacity-75 hover:opacity-100"
            >
                <X className="w-3.5 h-3.5" />
            </button>
        </div>
    );
}

export function ConfirmDialog({
    dialog,
    onClose,
}: {
    dialog: ConfirmDialogState;
    onClose: () => void;
}) {
    const [busy, setBusy] = useState(false);

    if (!dialog) return null;

    return (
        <ModalBackdrop onClose={() => !busy && onClose()} zIndexClass="z-[120]">
            <div className="bg-[var(--bg-card)] border border-[var(--border-input)] rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl">
                <h3 className="font-bold text-lg text-[var(--text-main)]">{dialog.title}</h3>
                <p className="text-sm text-[var(--text-body)]">{dialog.message}</p>

                {dialog.warning && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 text-xs text-amber-500 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{dialog.warning}</span>
                    </div>
                )}

                <div className="flex justify-end gap-2.5 pt-2">
                    <button
                        type="button"
                        disabled={busy}
                        onClick={onClose}
                        className="px-4 py-2 text-[13px] text-[var(--text-muted)] hover:text-[var(--text-main)]"
                    >
                        {dialog.cancelText || "Hủy"}
                    </button>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                            setBusy(true);
                            try {
                                await dialog.onConfirm();
                            } finally {
                                setBusy(false);
                                onClose();
                            }
                        }}
                        className={`px-4 py-2 rounded-xl text-[13px] font-semibold text-white transition ${dialog.danger
                            ? "bg-red-600 hover:bg-red-500"
                            : "bg-[var(--accent)] hover:bg-[var(--accent-hover)]"
                            }`}
                    >
                        {busy ? "Đang xử lý..." : dialog.confirmText || "Đồng ý"}
                    </button>
                </div>
            </div>
        </ModalBackdrop>
    );
}


