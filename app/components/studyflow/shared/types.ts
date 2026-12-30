export type ThemeMode = "DARK" | "LIGHT";
export type ComprehensionLevel = 1 | 2 | 3 | 4;
export type MistakeReasonCode = 0 | 1 | 2 | 3 | 4 | 5;
export type DayOfWeekCode = 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type NoteBlock =
    | { id: string; type: "text"; html: string }
    | { id: string; type: "todo"; text: string; done: boolean }
    | { id: string; type: "image"; url: string; caption: string }
    | { id: string; type: "shape"; shapeKind: "box" | "pill" | "callout"; text: string }
    | { id: string; type: "quote"; text: string };

export type NotePayload = { text?: string; html?: string; blocks: NoteBlock[] };
export type NoteItem = { id: number; title: string; content: string; subjectId: number | null };

export type ScheduleItem = {
    id?: number;
    dayOfWeek: DayOfWeekCode;
    startTime: string;
    endTime: string;
};

export type GoalItem = {
    id: number;
    subjectId: number;
    chapterId: number;
    title: string;
    isCompleted: boolean;
};

export type ChapterItem = {
    id: number;
    subjectId: number;
    chapterNumber: number;
    title: string;
    isCompleted: boolean;
    goals: GoalItem[];
};

export type StudyLogItem = {
    id: number;
    goalId: number;
    subjectId?: number;
    chapterId?: number;
    chapterNumber?: number;
    lessonContent: string;
    durationMinutes: number;
    comprehensionLevel: ComprehensionLevel;
    mistakeReason: MistakeReasonCode | null;
    note: string;
    fileName?: string | null;
    fileUrl?: string | null;
    createdAt: string;
    studiedAt?: string;
    sessionMode?: "MANUAL" | "TIMER";
    plannedDurationMinutes?: number | null;
    durationSeconds?: number | null;
};

export type SubjectItem = {
    id: number;
    name: string;
    semesterId: number | null;
    teacherName: string;
    credits: number;
    totalChapters: number;
    startDate: string;
    endDate: string;
    createdAt?: string | null;
    lastStudiedAt?: string | null;
    processWeight: number | null;
    practiceWeight: number | null;
    midtermWeight: number | null;
    finalWeight: number | null;
    schedules: ScheduleItem[];
    daysUntilExam: number;
    progressPercent: number;
    completedChapters: number;
    statusColor: "GREEN" | "YELLOW" | "RED";
    chapters: ChapterItem[];
    logs: StudyLogItem[];
};

export type DailySuggestionItem = {
    id?: number;
    subjectId: number;
    subjectName: string;
    chapterId: number;
    chapterTitle: string;
    goalId: number;
    goalTitle: string;
    suggestedMins: number;
    reason: string;
    isDone?: boolean;
};

export type DashboardData = {
    user: {
        fullName: string;
        email: string;
        emailVerified: boolean;
        currentStreak: number;
        lastStudyDate?: string | null;
        createdAt?: string | null;
        themeColor?: string;
        themeMode?: ThemeMode;
        gender?: "MALE" | "FEMALE" | "OTHER" | null;
        birthDate?: string | null;
        profilePromptDismissed?: boolean;
    };
    semesters: { id: number; name: string }[];
    subjects: SubjectItem[];
    alerts: { subjectId: number; subjectName: string; message: string }[];
    dailySuggestions?: DailySuggestionItem[];
    weakPoints: {
        subjectId: number;
        subjectName: string;
        chapterId?: number;
        chapterNumber: number;
        goalId?: number;
        goalTitle?: string;
        notUnderstoodCount: number;
        ratioPercent: number;
    }[];
    notes: NoteItem[];
};

export type ToastState = { type: "success" | "error" | "warning"; message: string } | null;

export type ConfirmDialogState = {
    title: string;
    message: string;
    warning?: string;
    confirmText?: string;
    cancelText?: string;
    danger?: boolean;
    onConfirm: () => void | Promise<void>;
} | null;

export const ALLOWED_LOG_EXTENSIONS = [".pdf", ".doc", ".xls", ".jpg", ".png"];

export const ACCOUNT_THEME_OPTIONS = [
    { id: "PURPLE", name: "Tím Obsidian", dot: "#a855f7" },
    { id: "PINK", name: "Hồng Pastel", dot: "#f472b6" },
    { id: "GREEN", name: "Xanh Lá", dot: "#10b981" },
    { id: "BLUE", name: "Xanh Dương", dot: "#3b82f6" },
    { id: "AMBER", name: "Cam Hổ Phách", dot: "#f59e0b" },
];

export const DAY_OF_WEEK_OPTIONS: { code: DayOfWeekCode; label: string }[] = [
    { code: 2, label: "T2" }, { code: 3, label: "T3" }, { code: 4, label: "T4" },
    { code: 5, label: "T5" }, { code: 6, label: "T6" }, { code: 7, label: "T7" },
    { code: 8, label: "CN" },
];

export const COMPREHENSION_CHOICES: {
    value: ComprehensionLevel;
    label: string;
    dotClass: string;
    barClass: string;
}[] = [
        { value: 1, label: "1 - Làm đúng hết / Hiểu toàn bộ", dotClass: "bg-emerald-500", barClass: "bg-emerald-500" },
        { value: 2, label: "2 - Còn sai vài chỗ / Hiểu ý chính", dotClass: "bg-amber-400", barClass: "bg-amber-400" },
        { value: 3, label: "3 - Sai khá nhiều / Chỉ hiểu vài ý", dotClass: "bg-orange-500", barClass: "bg-orange-500" },
        { value: 4, label: "4 - Chưa làm được / Chưa nắm kiến thức", dotClass: "bg-rose-600", barClass: "bg-rose-600" },
    ];

export const MISTAKE_REASONS: { value: MistakeReasonCode; label: string }[] = [
    { value: 1, label: "1 - Quên kiến thức / công thức" },
    { value: 2, label: "2 - Đọc nhầm / hiểu sai yêu cầu đề" },
    { value: 3, label: "3 - Hổng kiến thức nền" },
    { value: 4, label: "4 - Chưa biết cách áp dụng / giải bài tập" },
    { value: 5, label: "5 - Bất cẩn / lỗi trình bày" },
];
