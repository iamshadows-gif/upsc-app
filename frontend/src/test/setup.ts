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

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
});
