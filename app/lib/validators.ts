// File: app/lib/validators.ts
export const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
export const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const ALLOWED_LOG_EXTENSIONS = [".pdf", ".doc", ".xls", ".jpg", ".png"] as const;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_NOTE_CONTENT_LENGTH = 10 * 1024 * 1024;

export const VALID_THEME_MODES = ["LIGHT", "DARK"] as const;
export type ThemeMode = (typeof VALID_THEME_MODES)[number];

export const VALID_ACCENT_COLORS = ["PURPLE", "PINK", "GREEN", "BLUE", "AMBER"] as const;
export type AccentColor = (typeof VALID_ACCENT_COLORS)[number];

export const VALID_STUDY_MODES = ["MANUAL", "TIMER"] as const;
export type StudyMode = (typeof VALID_STUDY_MODES)[number];

export const VALID_DAYS = [2, 3, 4, 5, 6, 7, 8] as const;

export interface ScheduleInput {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface ValidationResult {
  valid: boolean;
  error: string | null;
}

export function normalizeKey(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

export function isPositiveInt(val: unknown): boolean {
  if (typeof val === "boolean" || val === null || val === undefined) return false;
  if (typeof val === "string" && !val.trim()) return false;
  const n = Number(val);
  return Number.isInteger(n) && n > 0;
}

export function isDuplicateError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "P2002"
  );
}

export function isForeignKeyError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "P2003"
  );
}

export async function readJsonObject(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const raw: unknown = await req.json();
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      return null;
    }
    return raw as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function parseDateOnly(raw: unknown): Date | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const dt = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== trimmed) {
    return null;
  }
  return dt;
}

export function getVietnamDateOnly(date = new Date()): Date {
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const ymd = vn.toISOString().slice(0, 10);
  return new Date(`${ymd}T00:00:00.000Z`);
}

export function isNonEmptyString(val: unknown, maxLen = 255): val is string {
  return typeof val === "string" && val.trim().length > 0 && val.trim().length <= maxLen;
}

export function isValidEmail(val: unknown): val is string {
  if (typeof val !== "string") return false;
  const trimmed = val.trim();
  return trimmed.length <= 191 && EMAIL_REGEX.test(trimmed);
}

export function isValidPositiveInt(val: unknown, min = 1, max = 1000): val is number {
  if (typeof val === "boolean" || val === null || val === undefined) return false;
  if (typeof val === "string" && !val.trim()) return false;
  const num = Number(val);
  return Number.isInteger(num) && num >= min && num <= max;
}

export function isValidDateString(val: unknown): val is string {
  if (typeof val !== "string" || !val.trim()) return false;
  const d = new Date(val);
  return !Number.isNaN(d.getTime());
}

export function isValidTimeString(val: unknown): val is string {
  return typeof val === "string" && TIME_REGEX.test(val.trim());
}

export function isValidJsonString(val: unknown): val is string {
  if (typeof val !== "string") return false;
  try {
    JSON.parse(val);
    return true;
  } catch {
    return false;
  }
}

export function isSafeFileUrl(url: string): boolean {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return true;
  return /^data:(application\/(pdf|msword|vnd\.ms-excel|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet)|octet-stream)|image\/(jpeg|jpg|png)|);base64,/i.test(
    trimmed
  );
}

export function validateEmail(email: unknown): boolean {
  return isValidEmail(email);
}

export function validatePassword(val: unknown): string | null {
  if (typeof val !== "string" || val.length < 6) {
    return "Mật khẩu phải có ít nhất 6 ký tự.";
  }
  if (val.length > 128) {
    return "Mật khẩu không được vượt quá 128 ký tự.";
  }
  return null;
}

export function validateOtp(val: unknown): string | null {
  if (typeof val !== "string" || !/^\d{6}$/.test(val.trim())) {
    return "Mã OTP phải gồm đúng 6 chữ số.";
  }
  return null;
}

export function validateTitleInput(title: unknown, label = "Tiêu đề", maxLen = 200): string | null {
  if (!isNonEmptyString(title, maxLen)) {
    return `${label} không được để trống và tối đa ${maxLen} ký tự.`;
  }
  return null;
}

export function validateThemeInput(body: unknown): string | null {
  if (!body || typeof body !== "object") {
    return "Dữ liệu giao diện không hợp lệ.";
  }
  const input = body as Record<string, unknown>;
  if (
    input.themeMode !== undefined &&
    (typeof input.themeMode !== "string" || !VALID_THEME_MODES.includes(input.themeMode as ThemeMode))
  ) {
    return "themeMode không hợp lệ (chỉ chấp nhận LIGHT hoặc DARK).";
  }
  if (
    input.accentColor !== undefined &&
    (typeof input.accentColor !== "string" ||
      !VALID_ACCENT_COLORS.includes(input.accentColor as AccentColor))
  ) {
    return "accentColor không hợp lệ.";
  }
  return null;
}



