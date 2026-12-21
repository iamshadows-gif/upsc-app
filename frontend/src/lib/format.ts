import type { Lang } from "../types/api";

const locale = (lang: Lang) => (lang === "hi" ? "hi-IN" : "en-IN");

/** YYYY-MM-DD (calendar date, no timezone shift). */
export function formatCalendarDate(date: string, lang: Lang): string {
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return date;
  return new Intl.DateTimeFormat(locale(lang), { dateStyle: "long", timeZone: "UTC" }).format(d);
}

/** ISO UTC timestamp shown as a local date. */
export function formatTimestampDate(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale(lang), { dateStyle: "medium" }).format(d);
}

export function formatNumber(n: number, lang: Lang): string {
  return new Intl.NumberFormat(locale(lang)).format(n);
}

export function percent(correct: number, attempted: number): number | null {
  return attempted > 0 ? Math.round((correct / attempted) * 100) : null;
}

/** Whitespace-delimited word count (works for Latin and Devanagari). */
export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function newId(prefix: string): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return `${prefix}_${c.randomUUID()}`;
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
