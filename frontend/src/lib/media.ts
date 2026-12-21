import { useEffect, useState } from "react";

/** Breakpoints shared by CSS and JS. Keep in sync with src/styles/shell.css and screens.css. */
export const BREAKPOINTS = {
  /** header pill nav → bottom tab bar; single-column page layouts */
  nav: "(max-width: 52rem)",
  /** stacked → two-column page layouts */
  wide: "(min-width: 60rem)",
} as const;

function getMql(query: string): MediaQueryList | null {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return null;
  try {
    return window.matchMedia(query);
  } catch {
    return null;
  }
}

export function matchesQuery(query: string): boolean {
  return getMql(query)?.matches ?? false;
}

/**
 * Subscribes to a CSS media query. Where matchMedia is missing (SSR, old
 * embedded browsers) it reports `false`, which is the desktop-first default;
 * CSS still lays the page out responsively in that case.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => matchesQuery(query));

  useEffect(() => {
    const mql = getMql(query);
    if (!mql) return;
    const update = () => setMatches(mql.matches);
    update();
    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", update);
      return () => mql.removeEventListener("change", update);
    }
    // Safari < 14
    if (typeof mql.addListener === "function") {
      mql.addListener(update);
      return () => mql.removeListener(update);
    }
    return;
  }, [query]);

  return matches;
}

/** True on phones: the header nav becomes a bottom bar and secondary panels collapse. */
export function useIsNarrow(): boolean {
  return useMediaQuery(BREAKPOINTS.nav);
}
