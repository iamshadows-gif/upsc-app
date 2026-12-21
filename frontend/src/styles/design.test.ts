import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Vitest runs with the frontend package as the working directory.
const stylesDir = join(process.cwd(), "src", "styles");
const read = (name: string) => readFileSync(join(stylesDir, name), "utf8");

const tokens = read("./tokens.css");
const base = read("./base.css");
const shell = read("./shell.css");
const components = read("./components.css");
const screens = read("./screens.css");
const entry = readFileSync(join(process.cwd(), "src", "styles.css"), "utf8");
const indexHtml = readFileSync(join(process.cwd(), "index.html"), "utf8");

/** Returns the body of the first rule whose selector starts with `selector`. */
function ruleBody(css: string, selector: string): string {
  const start = css.indexOf(selector);
  expect(start, `selector ${selector} must exist`).toBeGreaterThan(-1);
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    else if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  throw new Error(`unbalanced block for ${selector}`);
}

/** Colour tokens that must exist in both palettes (type/space tokens are theme-independent). */
const PALETTE_PREFIXES = [
  "--bg",
  "--surface",
  "--ink",
  "--muted",
  "--line",
  "--accent",
  "--ai",
  "--ok",
  "--warn",
  "--bad",
  "--focus",
  "--overlay",
  "--shadow",
  "--gradient",
  "--tile",
];

function customProperties(css: string): string[] {
  return [...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]).sort();
}

describe("Design tokens", () => {
  it("re-declares every colour token in the dark theme", () => {
    const light = customProperties(ruleBody(tokens, ":root {"));
    const dark = customProperties(ruleBody(tokens, '[data-theme="dark"] {'));
    const paletteOnly = (props: string[]) =>
      props.filter((p) => PALETTE_PREFIXES.some((prefix) => p.startsWith(prefix)));
    expect(dark.length).toBeGreaterThan(30);
    expect(paletteOnly(dark)).toEqual(paletteOnly(light));
  });

  it("defines a full palette for both themes", () => {
    for (const token of ["--bg", "--surface", "--ink", "--muted", "--line", "--accent", "--ai", "--ok", "--bad", "--focus"]) {
      expect(tokens).toContain(`${token}:`);
    }
    expect(tokens).toMatch(/color-scheme:\s*light/);
    expect(tokens).toMatch(/color-scheme:\s*dark/);
  });

  it("uses a tap target of at least 2.5rem and a readable measure", () => {
    expect(tokens).toMatch(/--tap:\s*2\.75rem/);
    expect(tokens).toMatch(/--measure:\s*\d+ch/);
    expect(ruleBody(components, ".btn {")).toContain("min-height: var(--tap)");
  });
});

describe("Responsive CSS", () => {
  const all = [base, shell, components, screens].join("\n");

  it("declares the mobile and desktop breakpoints used by the JS hooks", () => {
    // Keep in sync with BREAKPOINTS in src/lib/media.ts
    expect(all).toMatch(/@media \(max-width: 51\.999rem\)/);
    expect(all).toMatch(/@media \(min-width: 52rem\)/);
    expect(all).toMatch(/@media \(min-width: 60rem\)/);
    expect(all).toMatch(/@media \(max-width: 59\.999rem\)/);
  });

  it("moves the navigation into a fixed bottom bar on phones", () => {
    const mobile = all.slice(all.indexOf("@media (max-width: 51.999rem)"));
    expect(mobile).toContain(".nav {");
    expect(mobile).toContain("position: fixed");
    expect(mobile).toContain("bottom: 0");
    expect(mobile).toContain("env(safe-area-inset-bottom)");
  });

  it("never uses viewport units that cause horizontal scrolling", () => {
    expect(all).not.toMatch(/\b100vw\b/);
    expect(all).not.toMatch(/width:\s*100vw/);
  });

  it("lets long filenames and Hindi text wrap instead of overflowing", () => {
    expect(base).toContain("overflow-wrap: break-word");
    expect(components).toMatch(/\.filename[\s\S]*?overflow-wrap: anywhere/);
  });

  it("respects reduced-motion preferences", () => {
    expect(all).toContain("prefers-reduced-motion: reduce");
  });

  it("loads every layer from the single style entry point", () => {
    for (const file of ["./styles/tokens.css", "./styles/base.css", "./styles/shell.css", "./styles/components.css", "./styles/screens.css"]) {
      expect(entry).toContain(`@import "${file}"`);
    }
  });
});

describe("HTML shell", () => {
  it("sets a responsive viewport and a theme colour", () => {
    expect(indexHtml).toContain("width=device-width, initial-scale=1.0");
    expect(indexHtml).toContain("viewport-fit=cover");
    expect(indexHtml).toContain('name="theme-color"');
    expect(indexHtml).toContain('name="color-scheme"');
  });

  it("applies the saved theme before React mounts (no flash of the wrong theme)", () => {
    expect(indexHtml).toContain("upsc.v1.theme");
    expect(indexHtml).toContain('document.documentElement.dataset.theme');
  });
});

describe("Design language: bento, glass, reading", () => {
  it("lays the dashboard out as a twelve-column bento grid above 60rem", () => {
    expect(screens).toMatch(/\.bento\s*{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/s);
    const desktop = screens.slice(screens.indexOf("@media (min-width: 60rem)"));
    expect(desktop).toMatch(/\.bento\s*{[^}]*grid-template-columns:\s*repeat\(12,/s);
    for (const span of ["4", "5", "7"]) {
      expect(screens).toContain(`.bento__span-${span} {`);
    }
    // Tiles never stretch to fill a neighbour's height.
    expect(screens).toMatch(/\.bento > \*\s*{[^}]*align-self:\s*start/s);
  });

  it("uses glass for the navigation only", () => {
    expect(shell).toContain("backdrop-filter: blur(18px)");
    expect(components).not.toContain("backdrop-filter");
    expect(screens).not.toContain("backdrop-filter");
    expect(base).not.toContain("backdrop-filter");
    // Without backdrop-filter support the header/tab bar fall back to solid surfaces.
    expect(shell).toContain("@supports not");
    expect(shell).toMatch(/background:\s*var\(--surface\);/);
  });

  it("keeps reading and practice on flat surfaces", () => {
    expect(base).toMatch(/body\s*{[^}]*background:\s*var\(--bg\)/s);
    // No ambient background image behind content.
    expect(base).not.toContain("background-image: var(--bg-image)");
    // Reading body is a serif column with hairline separators, not cards.
    expect(screens).toMatch(/\.prose\s*{[^}]*font-family:\s*var\(--font-serif\)/s);
    expect(screens).toMatch(/\.section\s*{[^}]*border-top:\s*1px solid var\(--line\)/s);
    expect(screens).toContain("counter(section, decimal-leading-zero)");
  });

  it("keeps the filter toolbar compact instead of stacking full-width fields", () => {
    expect(components).toMatch(/\.filters\s*{[^}]*display:\s*flex/s);
    expect(components).toMatch(/\.filters__select\s*{[^}]*width:\s*auto/s);
    expect(components).toMatch(/\.filters__select\s*{[^}]*min-height:\s*2\.6rem/s);
    // Phones get the full tap height back.
    const mobile = components.slice(components.indexOf("@media (max-width: 51.999rem)", components.indexOf(".filters__panel")));
    expect(mobile).toContain("min-height: var(--tap)");
  });

  it("self-hosts the typefaces instead of calling a font CDN", () => {
    expect(entry).toContain('@import "./styles/fonts.css"');
    const fonts = read("./fonts.css");
    expect(fonts).toContain('font-family: "Inter Variable"');
    expect(fonts).toContain('font-family: "Fraunces Variable"');
    expect(fonts).toContain("format(\"woff2-variations\")");
    expect(fonts).not.toMatch(/https?:/);
  });
});
