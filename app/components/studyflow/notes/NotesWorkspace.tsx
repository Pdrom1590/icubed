// File: app/components/studyflow/notes/NotesWorkspace.tsx
"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
    ArrowDown, ArrowUp, Bold, Box, CheckSquare, FilePlus2, FileText, Gem, GripVertical,
    Image as ImageIcon, Italic, Plus, Quote, Save, Search, Square, Type, Underline, X,
} from "lucide-react";
import { NoteBlock, NoteItem, NotePayload, SubjectItem } from "../shared/types";
import CustomSelect, { SelectOption } from "../shared/CustomSelect";

type Props = {
    initialNotes: NoteItem[];
    subject: SubjectItem;
    userEmail: string;
};

const COLOR_SWATCHES = [
    { name: "Mặc định", hex: "#dcddde" },
    { name: "Tím Obsidian", hex: "#a855f7" },
    { name: "Tím nhạt", hex: "#c084fc" },
    { name: "Xanh ngọc", hex: "#10b981" },
    { name: "Vàng hổ phách", hex: "#f59e0b" },
];

const FONT_SIZE_OPTIONS: SelectOption[] = [
    { value: "2", label: "Cỡ nhỏ" },
    { value: "3", label: "Cỡ vừa" },
    { value: "4", label: "Cỡ lớn" },
    { value: "5", label: "Cỡ tiêu đề" },
];

function plainTextToHtml(text: string): string {
    if (!text) return "";
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\n/g, "<br>");
}

function parseNoteContent(raw: string): NotePayload {
    try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
            const existing: NoteBlock[] = Array.isArray(parsed.blocks) ? parsed.blocks : [];
            if (existing.some((b) => b.type === "text")) return { blocks: existing };
            const legacyHtml =
                typeof parsed.html === "string"
                    ? parsed.html
                    : typeof parsed.text === "string"
                        ? plainTextToHtml(parsed.text)
                        : "";
            const merged: NoteBlock[] = [];
            if (legacyHtml.trim() !== "" || existing.length === 0) {
                merged.push({ id: "block-init", type: "text", html: legacyHtml });
            }
            merged.push(...existing);
            return { blocks: merged };
        }
    } catch { }
    return { blocks: [{ id: "block-init", type: "text", html: plainTextToHtml(raw || "") }] };
}

function rgbToHex(color: string): string {
    if (!color) return "#dcddde";
    if (color.startsWith("#")) return color.toLowerCase();
    const match = color.match(/\d+/g);
    if (!match || match.length < 3) return "#dcddde";
    return `#${match.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`;
}

export default function NotesWorkspace({ initialNotes, subject, userEmail }: Props) {
    const router = useRouter();
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const textBlockRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const inputBlockRefs = useRef<Record<string, HTMLInputElement | null>>({});
    const savedRangeRef = useRef<Range | null>(null);
    const pendingFocusIdRef = useRef<string | null>(null);
    const insertAfterIdRef = useRef<string | null>(null);
    const userEmailRef = useRef(userEmail);

    const [notes, setNotes] = useState<NoteItem[]>(initialNotes);
    const [noteSearch, setNoteSearch] = useState("");
    const subNotesInit = initialNotes.filter((n) => n.subjectId === subject.id);
    const [activeNoteId, setActiveNoteId] = useState<number | null>(
        subNotesInit[0]?.id ?? null
    );
    const [noteTitle, setNoteTitle] = useState(subNotesInit[0]?.title || "");
    const [payload, setPayload] = useState<NotePayload>(
        parseNoteContent(subNotesInit[0]?.content || "")
    );
    const [saveStatus, setSaveStatus] = useState<"saved" | "saving">("saved");
    const [draggedId, setDraggedId] = useState<string | null>(null);
    const [dragOverId, setDragOverId] = useState<string | null>(null);
    const [formats, setFormats] = useState({
        bold: false, italic: false, underline: false, color: "#dcddde", fontSize: "3",
    });
    const [contextMenu, setContextMenu] = useState<{
        x: number; y: number; afterBlockId: string | null;
    } | null>(null);

    useEffect(() => {
        if (userEmailRef.current !== userEmail) {
            userEmailRef.current = userEmail;
            setNotes(initialNotes);
            setNoteSearch("");
        }
    }, [userEmail, initialNotes]);

    useEffect(() => {
        const subNotes = notes.filter((n) => n.subjectId === subject.id);
        if (subNotes.length > 0) {
            const found = subNotes.find((n) => n.id === activeNoteId) || subNotes[0];
            setActiveNoteId(found.id);
            setNoteTitle(found.title);
            setPayload(parseNoteContent(found.content));
        } else {
            setActiveNoteId(null);
            setNoteTitle("");
            setPayload({ blocks: [{ id: "block-init", type: "text", html: "" }] });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [subject.id]);

    useEffect(() => {
        payload.blocks.forEach((b) => {
            if (b.type === "text") {
                const el = textBlockRefs.current[b.id];
                if (el && el.innerHTML !== b.html) el.innerHTML = b.html || "";
            }
        });
        savedRangeRef.current = null;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeNoteId]);

    useEffect(() => {
        const id = pendingFocusIdRef.current;
        if (!id) return;
        pendingFocusIdRef.current = null;
        textBlockRefs.current[id]?.focus();
        inputBlockRefs.current[id]?.focus();
    }, [payload.blocks]);

    function syncBlocksFromDom(base: NoteBlock[] = payload.blocks): NoteBlock[] {
        return base.map((b) => {
            if (b.type === "text") {
                const el = textBlockRefs.current[b.id];
                if (el) return { ...b, html: el.innerHTML };
            }
            return b;
        });
    }

    async function saveCurrentNote(nextTitle = noteTitle, nextPayload?: NotePayload) {
        if (!activeNoteId) return;
        const synced = nextPayload ? nextPayload.blocks : syncBlocksFromDom();
        const plain = synced
            .map((b) =>
                b.type === "text"
                    ? textBlockRefs.current[b.id]?.innerText || ""
                    : b.type === "image"
                        ? b.caption
                        : b.text
            )
            .filter(Boolean)
            .join("\n");
        const serialized = JSON.stringify({ text: plain, blocks: synced });
        setSaveStatus("saving");
        setNotes((prev) =>
            prev.map((n) => (n.id === activeNoteId ? { ...n, title: nextTitle, content: serialized } : n))
        );
        await fetch("/api/notes", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: activeNoteId, title: nextTitle, content: serialized }),
        });
        setSaveStatus("saved");
    }

    const saveRef = useRef<() => void>(() => { });
    saveRef.current = () => {
        void saveCurrentNote();
    };

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
                e.preventDefault();
                saveRef.current();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, []);

    function saveSelection() {
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        if (Object.values(textBlockRefs.current).some((el) => el?.contains(range.commonAncestorContainer))) {
            savedRangeRef.current = range.cloneRange();
        }
    }

    function restoreSelection() {
        const sel = window.getSelection();
        if (!sel) return;
        if (savedRangeRef.current) {
            const container = savedRangeRef.current.commonAncestorContainer;
            const host = Object.values(textBlockRefs.current).find((el) => el?.contains(container));
            if (host) {
                host.focus();
                sel.removeAllRanges();
                sel.addRange(savedRangeRef.current);
                return;
            }
        }
        const firstText = payload.blocks.find((b) => b.type === "text");
        if (firstText) textBlockRefs.current[firstText.id]?.focus();
    }

    function syncFormats() {
        saveSelection();
        try {
            const rawSize = document.queryCommandValue("fontSize");
            setFormats({
                bold: document.queryCommandState("bold"),
                italic: document.queryCommandState("italic"),
                underline: document.queryCommandState("underline"),
                color: rgbToHex(document.queryCommandValue("foreColor")),
                fontSize: ["2", "3", "4", "5"].includes(rawSize) ? rawSize : "3",
            });
        } catch { }
    }

    function applyFormat(cmd: "bold" | "italic" | "underline" | "foreColor" | "fontSize", val?: string) {
        if (!activeNoteId) return;
        restoreSelection();
        try {
            document.execCommand("styleWithCSS", false, "true");
            document.execCommand(cmd, false, val);
        } catch { }
        saveSelection();
        syncFormats();
        const updated: NotePayload = { blocks: syncBlocksFromDom() };
        setPayload(updated);
        void saveCurrentNote(noteTitle, updated);
    }

    function openContextMenuAt(x: number, y: number, afterBlockId: string | null) {
        const safeX = Math.max(12, Math.min(x, window.innerWidth - 268));
        const safeY = Math.max(12, Math.min(y, window.innerHeight - 262));
        setContextMenu({ x: safeX, y: safeY, afterBlockId });
    }

    function insertBlock(block: NoteBlock, afterId: string | null = null) {
        const synced = syncBlocksFromDom();
        const idx = afterId ? synced.findIndex((b) => b.id === afterId) : -1;
        const nextBlocks =
            idx >= 0 ? [...synced.slice(0, idx + 1), block, ...synced.slice(idx + 1)] : [...synced, block];
        pendingFocusIdRef.current = block.id;
        const updated = { blocks: nextBlocks };
        setPayload(updated);
        setContextMenu(null);
        void saveCurrentNote(noteTitle, updated);
    }

    function updateBlock(id: string, patch: Partial<NoteBlock>) {
        setPayload({
            blocks: syncBlocksFromDom().map((b) => (b.id === id ? ({ ...b, ...patch } as NoteBlock) : b)),
        });
    }

    function removeBlock(id: string) {
        const filtered = syncBlocksFromDom().filter((b) => b.id !== id);
        const updated: NotePayload = {
            blocks: filtered.length > 0 ? filtered : [{ id: Date.now().toString(), type: "text", html: "" }],
        };
        setPayload(updated);
        void saveCurrentNote(noteTitle, updated);
    }

    function moveBlock(id: string, dir: "up" | "down") {
        const synced = syncBlocksFromDom();
        const idx = synced.findIndex((b) => b.id === id);
        const to = dir === "up" ? idx - 1 : idx + 1;
        if (idx === -1 || to < 0 || to >= synced.length) return;
        const copy = [...synced];
        const [moved] = copy.splice(idx, 1);
        copy.splice(to, 0, moved);
        const updated = { blocks: copy };
        setPayload(updated);
        void saveCurrentNote(noteTitle, updated);
    }

    function handleDrop(targetId: string) {
        if (!draggedId || draggedId === targetId) {
            setDraggedId(null);
            setDragOverId(null);
            return;
        }
        const synced = syncBlocksFromDom();
        const from = synced.findIndex((b) => b.id === draggedId);
        const to = synced.findIndex((b) => b.id === targetId);
        if (from !== -1 && to !== -1) {
            const copy = [...synced];
            const [moved] = copy.splice(from, 1);
            copy.splice(to, 0, moved);
            const updated = { blocks: copy };
            setPayload(updated);
            void saveCurrentNote(noteTitle, updated);
        }
        setDraggedId(null);
        setDragOverId(null);
    }

    async function createNewNote() {
        const res = await fetch("/api/notes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: `Ghi chú ${subject.name}`, subjectId: subject.id }),
        });
        if (res.ok) {
            const created: NoteItem = await res.json();
            setNotes((prev) => [created, ...prev]);
            setActiveNoteId(created.id);
            setNoteTitle(created.title);
            setPayload(parseNoteContent(created.content));
            router.refresh();
        }
    }

    async function deleteNote(e: React.MouseEvent, id: number) {
        e.stopPropagation();
        await fetch("/api/notes", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id }),
        });
        const remaining = notes.filter((n) => n.id !== id);
        setNotes(remaining);
        if (activeNoteId === id) {
            const fallback = remaining.find((n) => n.subjectId === subject.id) || null;
            setActiveNoteId(fallback?.id ?? null);
            setNoteTitle(fallback?.title || "");
            setPayload(parseNoteContent(fallback?.content || ""));
        }
        router.refresh();
    }

    const subjectNotes = notes
        .filter((n) => n.subjectId === subject.id)
        .filter((n) => n.title.toLowerCase().includes(noteSearch.trim().toLowerCase()));

    return (
        <div onClick={() => setContextMenu(null)} className="flex-1 flex flex-col overflow-hidden">
            <div className="h-11 bg-[var(--bg-sidebar)] border-b border-[var(--border-main)] px-3 sm:px-4 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 overflow-x-auto">
                    {subjectNotes.map((tab) => {
                        const active = tab.id === activeNoteId;
                        return (
                            <div
                                key={tab.id}
                                onClick={() => {
                                    setActiveNoteId(tab.id);
                                    setNoteTitle(tab.title);
                                    setPayload(parseNoteContent(tab.content));
                                }}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-t-lg text-xs cursor-pointer border-t border-x max-w-[180px] shrink-0 transition ${active
                                        ? "bg-[var(--bg-surface)] text-[var(--text-main)] border-[var(--border-card)] border-t-[var(--accent-bright)]"
                                        : "bg-[var(--bg-card)] text-[var(--text-muted)] border-transparent hover:bg-[var(--bg-hover)]"
                                    }`}
                            >
                                <FileText className="w-3.5 h-3.5 text-[var(--accent-bright)] shrink-0" />
                                <span className="truncate">{tab.title}</span>
                                <button
                                    type="button"
                                    onClick={(e) => deleteNote(e, tab.id)}
                                    className="text-[var(--text-subtle)] hover:text-red-500"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        );
                    })}
                    <button
                        type="button"
                        onClick={createNewNote}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)] text-xs font-medium shrink-0"
                    >
                        <FilePlus2 className="w-3.5 h-3.5" /> Mới
                    </button>
                </div>

                <div className="relative w-44 hidden md:block">
                    <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                        value={noteSearch}
                        onChange={(e) => setNoteSearch(e.target.value)}
                        placeholder="Tìm ghi chú..."
                        className="w-full bg-[var(--bg-input)] border border-[var(--border-main)] focus:border-[var(--accent-bright)] rounded-lg pl-8 pr-2.5 py-1 text-xs text-[var(--text-main)] focus:outline-none"
                    />
                </div>
            </div>

            <div
                onContextMenu={(e) => {
                    if (!activeNoteId) return;
                    e.preventDefault();
                    openContextMenuAt(
                        e.clientX,
                        e.clientY,
                        payload.blocks[payload.blocks.length - 1]?.id || null
                    );
                }}
                className="flex-1 overflow-y-auto select-text"
            >
                {!activeNoteId ? (
                    <div className="h-full flex flex-col items-center justify-center text-center space-y-3.5 p-6">
                        <div className="w-16 h-16 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center">
                            <Box className="w-8 h-8 text-[var(--accent-bright)]" />
                        </div>
                        <h2 className="text-lg font-bold text-[var(--text-main)]">
                            Môn {subject.name} chưa có trang ghi chú
                        </h2>
                        <button
                            type="button"
                            onClick={createNewNote}
                            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold"
                        >
                            <Plus className="w-4 h-4" /> Tạo trang Notes mới
                        </button>
                    </div>
                ) : (
                    <div className="px-4 sm:px-7 py-5 max-w-4xl mx-auto space-y-3 pb-24">
                        <input
                            value={noteTitle}
                            onChange={(e) => setNoteTitle(e.target.value)}
                            onBlur={() => void saveCurrentNote(noteTitle)}
                            placeholder="Tiêu đề ghi chú..."
                            className="w-full bg-transparent text-xl sm:text-3xl font-extrabold text-[var(--text-main)] focus:outline-none border-b border-[var(--border-main)] focus:border-[var(--accent-bright)] pb-2"
                        />

                        <div className="space-y-2.5 pt-1">
                            {payload.blocks.map((block, index) => (
                                <div
                                    key={block.id}
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        if (draggedId && draggedId !== block.id) setDragOverId(block.id);
                                    }}
                                    onDragLeave={() => {
                                        if (dragOverId === block.id) setDragOverId(null);
                                    }}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        handleDrop(block.id);
                                    }}
                                    onContextMenu={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        openContextMenuAt(e.clientX, e.clientY, block.id);
                                    }}
                                    className={`group relative flex items-start gap-1 rounded-xl ${draggedId === block.id ? "opacity-40" : ""
                                        } ${dragOverId === block.id ? "border-t-2 border-[var(--accent-bright)] pt-1" : ""}`}
                                >
                                    <div className="flex items-center gap-0.5 pt-2 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 shrink-0">
                                        <span
                                            draggable
                                            onDragStart={(e) => {
                                                setDraggedId(block.id);
                                                e.dataTransfer.effectAllowed = "move";
                                            }}
                                            onDragEnd={() => {
                                                setDraggedId(null);
                                                setDragOverId(null);
                                            }}
                                            className="hidden sm:inline-flex p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-subtle)] cursor-grab"
                                        >
                                            <GripVertical className="w-3.5 h-3.5" />
                                        </span>
                                        <button
                                            type="button"
                                            disabled={index === 0}
                                            onClick={() => moveBlock(block.id, "up")}
                                            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-subtle)] disabled:opacity-25"
                                        >
                                            <ArrowUp className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            disabled={index === payload.blocks.length - 1}
                                            onClick={() => moveBlock(block.id, "down")}
                                            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--text-subtle)] disabled:opacity-25"
                                        >
                                            <ArrowDown className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                const r = e.currentTarget.getBoundingClientRect();
                                                openContextMenuAt(r.left, r.bottom + 6, block.id);
                                            }}
                                            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[var(--accent-bright)]"
                                        >
                                            <Plus className="w-3.5 h-3.5" />
                                        </button>
                                    </div>

                                    <div className="flex-1 min-w-0">
                                        {block.type === "text" && (
                                            <div
                                                ref={(el) => {
                                                    textBlockRefs.current[block.id] = el;
                                                    if (el && document.activeElement !== el && el.innerHTML !== block.html) {
                                                        el.innerHTML = block.html || "";
                                                    }
                                                }}
                                                contentEditable
                                                suppressContentEditableWarning
                                                data-placeholder={
                                                    index === 0
                                                        ? "Bắt đầu viết ghi chú (bấm + hoặc chuột phải để chèn khối)..."
                                                        : "Viết tiếp nội dung..."
                                                }
                                                onInput={() => {
                                                    const el = textBlockRefs.current[block.id];
                                                    if (el && el.innerText.trim() === "" && !el.querySelector("img")) {
                                                        el.innerHTML = "";
                                                    }
                                                    syncFormats();
                                                }}
                                                onKeyUp={syncFormats}
                                                onMouseUp={syncFormats}
                                                onBlur={() => {
                                                    saveSelection();
                                                    const next = { blocks: syncBlocksFromDom() };
                                                    setPayload(next);
                                                    void saveCurrentNote(noteTitle, next);
                                                }}
                                                className="w-full min-h-[34px] py-1 px-2 rounded-lg hover:bg-[var(--bg-hover)]/50 focus:bg-[var(--bg-card)] bg-transparent text-base sm:text-lg text-[var(--text-body)] focus:outline-none leading-relaxed whitespace-pre-wrap break-words empty:before:content-[attr(data-placeholder)] empty:before:text-[var(--text-subtle)] empty:before:pointer-events-none"
                                            />
                                        )}

                                        {block.type === "todo" && (
                                            <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] px-3 py-2.5 flex items-center gap-2.5">
                                                <input
                                                    type="checkbox"
                                                    checked={block.done}
                                                    onChange={(e) => {
                                                        updateBlock(block.id, { done: e.target.checked });
                                                        void saveCurrentNote();
                                                    }}
                                                    className="w-4 h-4 accent-[var(--accent)] shrink-0"
                                                />
                                                <input
                                                    ref={(el) => {
                                                        inputBlockRefs.current[block.id] = el;
                                                    }}
                                                    value={block.text}
                                                    placeholder="Mục cần hoàn thành..."
                                                    onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                                                    onBlur={() => void saveCurrentNote()}
                                                    className={`flex-1 bg-transparent text-sm sm:text-base focus:outline-none ${block.done
                                                            ? "line-through text-[var(--text-subtle)]"
                                                            : "text-[var(--text-main)]"
                                                        }`}
                                                />
                                            </div>
                                        )}

                                        {block.type === "image" && (
                                            <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] p-3 space-y-2">
                                                <img
                                                    src={block.url}
                                                    alt={block.caption}
                                                    className="max-h-80 w-full rounded-lg border border-[var(--border-main)] object-contain"
                                                />
                                                <input
                                                    value={block.caption}
                                                    placeholder="Chú thích hình ảnh..."
                                                    onChange={(e) => updateBlock(block.id, { caption: e.target.value })}
                                                    onBlur={() => void saveCurrentNote()}
                                                    className="w-full bg-transparent text-xs text-[var(--text-muted)] focus:outline-none"
                                                />
                                            </div>
                                        )}

                                        {block.type === "shape" && (
                                            <div className="p-3.5 border-2 border-[var(--accent-bright)] bg-[var(--accent-soft)] rounded-xl border-l-8">
                                                <input
                                                    ref={(el) => {
                                                        inputBlockRefs.current[block.id] = el;
                                                    }}
                                                    value={block.text}
                                                    placeholder="Nhập nội dung khung ghi nhớ..."
                                                    onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                                                    onBlur={() => void saveCurrentNote()}
                                                    className="w-full bg-transparent text-sm sm:text-base font-semibold text-[var(--text-main)] focus:outline-none"
                                                />
                                            </div>
                                        )}

                                        {block.type === "quote" && (
                                            <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-card)] px-3 py-2.5">
                                                <div className="border-l-4 border-[var(--accent-bright)] pl-3 italic">
                                                    <input
                                                        ref={(el) => {
                                                            inputBlockRefs.current[block.id] = el;
                                                        }}
                                                        value={block.text}
                                                        placeholder="Nhập trích dẫn hoặc công thức..."
                                                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                                                        onBlur={() => void saveCurrentNote()}
                                                        className="w-full bg-transparent text-sm sm:text-base text-[var(--accent-text)] focus:outline-none"
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => removeBlock(block.id)}
                                        className="mt-2 p-1 rounded hover:bg-red-500/15 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 text-[var(--text-subtle)] hover:text-red-500 shrink-0"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Toolbar định dạng */}
            <div className="min-h-12 bg-[var(--bg-sidebar)] border-t border-[var(--border-main)] px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2 flex-wrap shrink-0">
                <div className="flex items-center gap-2 flex-wrap">
                    <CustomSelect
                        value={formats.fontSize}
                        options={FONT_SIZE_OPTIONS}
                        menuPlacement="top"
                        preserveFocus
                        onBeforeOpen={saveSelection}
                        onChange={(val) => applyFormat("fontSize", val)}
                        className="w-28 sm:w-32"
                        buttonClassName="!rounded-lg !px-2.5 !py-1 !text-xs"
                    />
                    <div className="flex items-center bg-[var(--bg-card)] rounded-lg border border-[var(--border-input)] overflow-hidden">
                        {[
                            { cmd: "bold" as const, active: formats.bold, Icon: Bold },
                            { cmd: "italic" as const, active: formats.italic, Icon: Italic },
                            { cmd: "underline" as const, active: formats.underline, Icon: Underline },
                        ].map(({ cmd, active, Icon }) => (
                            <button
                                key={cmd}
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    applyFormat(cmd);
                                }}
                                className={`p-1.5 transition ${active
                                        ? "bg-[var(--accent)] text-white"
                                        : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                                    }`}
                            >
                                <Icon className="w-4 h-4" />
                            </button>
                        ))}
                    </div>
                    <div className="flex items-center gap-1.5 pl-0.5">
                        {COLOR_SWATCHES.map((c) => (
                            <button
                                key={c.hex}
                                type="button"
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    applyFormat("foreColor", c.hex);
                                }}
                                style={{ backgroundColor: c.hex }}
                                title={c.name}
                                className={`w-4 h-4 rounded-full border transition ${formats.color === c.hex
                                        ? "ring-2 ring-[var(--accent-bright)] scale-110"
                                        : "border-black/30 hover:scale-110"
                                    }`}
                            />
                        ))}
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => void saveCurrentNote()}
                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)] font-medium ml-auto"
                >
                    <Save className="w-3.5 h-3.5 text-[var(--accent-bright)]" />
                    <span>{saveStatus === "saving" ? "Đang lưu..." : "Lưu Note"}</span>
                </button>
            </div>

            {/* Menu chèn khối */}
            {contextMenu && (
                <div
                    onClick={(e) => e.stopPropagation()}
                    style={{ top: contextMenu.y, left: contextMenu.x }}
                    className="fixed z-50 w-64 bg-[var(--bg-card)] border border-[var(--accent-border)] rounded-xl shadow-2xl p-1.5 space-y-1 text-sm"
                >
                    <p className="px-2.5 py-1 text-xs font-bold uppercase text-[var(--accent-bright)]">
                        Chèn vào vị trí này
                    </p>
                    <button
                        type="button"
                        onClick={() => insertBlock({ id: Date.now().toString(), type: "text", html: "" }, contextMenu.afterBlockId)}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-main)] flex items-center gap-2.5"
                    >
                        <Type className="w-4 h-4 text-[var(--accent-bright)]" /> Đoạn văn bản
                    </button>
                    <button
                        type="button"
                        onClick={() => insertBlock({ id: Date.now().toString(), type: "todo", text: "", done: false }, contextMenu.afterBlockId)}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-main)] flex items-center gap-2.5"
                    >
                        <CheckSquare className="w-4 h-4 text-[var(--accent-bright)]" /> To-do List
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            insertAfterIdRef.current = contextMenu.afterBlockId;
                            setContextMenu(null);
                            fileInputRef.current?.click();
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-main)] flex items-center gap-2.5"
                    >
                        <ImageIcon className="w-4 h-4 text-[var(--accent-bright)]" /> Hình ảnh (Từ máy)
                    </button>
                    <button
                        type="button"
                        onClick={() => insertBlock({ id: Date.now().toString(), type: "shape", shapeKind: "callout", text: "" }, contextMenu.afterBlockId)}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-main)] flex items-center gap-2.5"
                    >
                        <Square className="w-4 h-4 text-[var(--accent-bright)]" /> Shape (Khung khối)
                    </button>
                    <button
                        type="button"
                        onClick={() => insertBlock({ id: Date.now().toString(), type: "quote", text: "" }, contextMenu.afterBlockId)}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-main)] flex items-center gap-2.5"
                    >
                        <Quote className="w-4 h-4 text-[var(--accent-bright)]" /> Công thức / Trích dẫn
                    </button>
                </div>
            )}

            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const afterId = insertAfterIdRef.current;
                    const reader = new FileReader();
                    reader.onload = () =>
                        insertBlock(
                            { id: Date.now().toString(), type: "image", url: reader.result as string, caption: file.name },
                            afterId
                        );
                    reader.readAsDataURL(file);
                    e.target.value = "";
                }}
                className="hidden"
            />
        </div>
    );
}


