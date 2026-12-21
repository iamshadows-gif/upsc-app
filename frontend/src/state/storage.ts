import type { Lang } from "../types/api";

/** All browser-persisted keys, versioned. PDF bytes are never stored. */
export const STORAGE_KEYS = {
  prefs: "upsc.v1.prefs",
  theme: "upsc.v1.theme",
  drafts: "upsc.v1.drafts",
  filters: (editionId: string) => `upsc.v1.filters.${editionId}`, // sessionStorage
} as const;

function readJson<T>(storage: Storage | undefined, key: string, fallback: T): T {
  try {
    const raw = storage?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(storage: Storage | undefined, key: string, value: unknown): boolean {
  try {
    storage?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const local = (): Storage | undefined => (typeof window === "undefined" ? undefined : window.localStorage);
const session = (): Storage | undefined => (typeof window === "undefined" ? undefined : window.sessionStorage);

export interface Prefs {
  language: Lang;
}

export function loadPrefs(): Prefs {
  const p = readJson<Partial<Prefs>>(local(), STORAGE_KEYS.prefs, {});
  return { language: p.language === "hi" ? "hi" : "en" };
}

export function savePrefs(p: Prefs): void {
  writeJson(local(), STORAGE_KEYS.prefs, p);
}

/** "system" follows the OS setting; light/dark are explicit student choices. */
export type ThemeMode = "system" | "light" | "dark";

export function loadTheme(): ThemeMode {
  try {
    const raw = local()?.getItem(STORAGE_KEYS.theme);
    return raw === "light" || raw === "dark" ? raw : "system";
  } catch {
    return "system";
  }
}

export function saveTheme(mode: ThemeMode): void {
  try {
    // Stored as a plain string so the inline bootstrap script in index.html can read it
    // before React mounts (no flash of the wrong theme).
    local()?.setItem(STORAGE_KEYS.theme, mode);
  } catch {
    /* storage can be unavailable (private mode); the app still works in-memory */
  }
}

export interface Draft {
  text: string;
  saved_at: string;
}

type DraftMap = Record<string, Draft>;

export function loadDraft(questionId: string): Draft | null {
  return readJson<DraftMap>(local(), STORAGE_KEYS.drafts, {})[questionId] ?? null;
}

export function saveDraft(questionId: string, text: string): Draft | null {
  const map = readJson<DraftMap>(local(), STORAGE_KEYS.drafts, {});
  const draft = { text, saved_at: new Date().toISOString() };
  map[questionId] = draft;
  return writeJson(local(), STORAGE_KEYS.drafts, map) ? draft : null;
}

export function loadFilters(editionId: string): string {
  return readJson<string>(session(), STORAGE_KEYS.filters(editionId), "");
}

export function saveFilters(editionId: string, query: string): void {
  writeJson(session(), STORAGE_KEYS.filters(editionId), query);
}
