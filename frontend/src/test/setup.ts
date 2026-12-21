import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Node 26 can expose an undefined Web Storage global to jsdom. Supply a
// per-test in-memory implementation when the environment does not provide it.
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key) => data.get(String(key)) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => { data.delete(String(key)); },
    setItem: (key, value) => { data.set(String(key), String(value)); },
  };
}
if (!window.localStorage) Object.defineProperty(window, "localStorage", { value: memoryStorage(), configurable: true });
if (!window.sessionStorage) Object.defineProperty(window, "sessionStorage", { value: memoryStorage(), configurable: true });

/* ---------------------------------------------------------------------------
   matchMedia stub.
   jsdom has no layout engine, so this stub evaluates the two query types the
   app uses (width breakpoints in px/rem and prefers-color-scheme) against
   window.innerWidth and a settable OS preference. Tests call setViewport() /
   setPrefersDark() from src/test/utils.tsx, which notify every listener.
   ------------------------------------------------------------------------- */
type MediaListener = (event: MediaQueryListEvent) => void;
interface StubEntry {
  media: string;
  listeners: Set<MediaListener>;
}
const mediaEntries = new Set<StubEntry>();
const osPreference = { dark: false };

function evalQuery(query: string): boolean {
  if (query.includes("prefers-color-scheme: dark")) return osPreference.dark;
  if (query.includes("prefers-reduced-motion: reduce")) return false;
  const width = window.innerWidth;
  const read = (re: RegExp, multiplier = 1) => {
    const m = re.exec(query);
    return m ? Number(m[1]) * multiplier : null;
  };
  const maxRem = read(/max-width:\s*([\d.]+)rem/);
  const minRem = read(/min-width:\s*([\d.]+)rem/);
  const maxPx = read(/max-width:\s*([\d.]+)px/);
  const minPx = read(/min-width:\s*([\d.]+)px/);
  if (maxRem !== null) return width <= maxRem * 16;
  if (minRem !== null) return width >= minRem * 16;
  if (maxPx !== null) return width <= maxPx;
  if (minPx !== null) return width >= minPx;
  return false;
}

function notifyMedia(): void {
  for (const entry of mediaEntries) {
    const event = { matches: evalQuery(entry.media), media: entry.media } as MediaQueryListEvent;
    for (const listener of entry.listeners) listener(event);
  }
}

Object.defineProperty(window, "matchMedia", {
  configurable: true,
  writable: true,
  value: (query: string): MediaQueryList => {
    const entry: StubEntry = { media: query, listeners: new Set() };
    mediaEntries.add(entry);
    const mql = {
      get matches() { return evalQuery(query); },
      get media() { return query; },
      onchange: null,
      addEventListener: (_type: string, listener: MediaListener) => entry.listeners.add(listener),
      removeEventListener: (_type: string, listener: MediaListener) => entry.listeners.delete(listener),
      addListener: (listener: MediaListener) => entry.listeners.add(listener),
      removeListener: (listener: MediaListener) => entry.listeners.delete(listener),
      dispatchEvent: () => true,
    };
    return mql as unknown as MediaQueryList;
  },
});

// Hooks used by src/test/utils.tsx
Object.defineProperty(window, "__upscMedia", {
  configurable: true,
  value: {
    notify: notifyMedia,
    setPrefersDark: (dark: boolean) => {
      osPreference.dark = dark;
      notifyMedia();
    },
  },
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
  mediaEntries.clear();
  osPreference.dark = false;
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: 1024 });
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("style");
});
