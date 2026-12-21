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
