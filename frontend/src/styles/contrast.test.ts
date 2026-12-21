import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** WCAG 2.1 contrast guard for both themes. Every pair below is text on its own surface. */
const css = readFileSync(join(process.cwd(), "src", "styles", "tokens.css"), "utf8");

function ruleBody(selector: string): string {
  const start = css.indexOf(selector);
  expect(start, `missing ${selector}`).toBeGreaterThan(-1);
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    else if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  throw new Error(`unbalanced ${selector}`);
}

type Palette = Record<string, string>;

function tokens(body: string): Palette {
  const out: Palette = {};
  for (const match of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[match[1]] = match[2].trim();
  return out;
}

type RGBA = [number, number, number, number];

function parseColor(value: string): RGBA {
  const hex = /^#([0-9a-f]{3,8})$/i.exec(value.trim());
  if (hex) {
    const raw = hex[1];
    const full = raw.length === 3 ? [...raw].map((c) => c + c).join("") : raw;
    return [
      parseInt(full.slice(0, 2), 16),
      parseInt(full.slice(2, 4), 16),
      parseInt(full.slice(4, 6), 16),
      full.length === 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1,
    ];
  }
  const rgb = /rgba?\(([^)]+)\)/i.exec(value);
  if (rgb) {
    const parts = rgb[1].split(",").map((p) => Number.parseFloat(p.trim()));
    return [parts[0], parts[1], parts[2], parts[3] ?? 1];
  }
  throw new Error(`cannot parse colour: ${value}`);
}

const WHITE: RGBA = [255, 255, 255, 1];

function composite(fg: RGBA, bg: RGBA): RGBA {
  if (fg[3] >= 1) return fg;
  return [
    fg[0] * fg[3] + bg[0] * (1 - fg[3]),
    fg[1] * fg[3] + bg[1] * (1 - fg[3]),
    fg[2] * fg[3] + bg[2] * (1 - fg[3]),
    1,
  ];
}

function luminance([r, g, b]: RGBA): number {
  const channel = (value: number) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(palette: Palette, fgKey: string, bgKey: string, baseKey = bgKey): number {
  const backdrop = composite(parseColor(palette[baseKey]), WHITE);
  const bg = composite(parseColor(palette[bgKey]), backdrop);
  const fg = composite(parseColor(palette[fgKey]), bg);
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

type Pair = [label: string, fg: string, bg: string, base?: string];

const PAIRS: Pair[] = [
  ["body text", "--ink", "--bg"],
  ["body text on a card", "--ink", "--surface"],
  ["secondary text on a card", "--muted", "--surface"],
  ["secondary text on an inset panel", "--muted", "--surface-2"],
  ["link text", "--accent-text", "--surface"],
  ["primary button label", "--accent-ink", "--accent"],
  ["AI badge text", "--ai-text", "--ai-soft", "--surface"],
  ["verified badge text", "--ok-text", "--ok-soft", "--surface"],
  ["warning text", "--warn-text", "--warn-soft", "--surface"],
  ["error text", "--bad-text", "--bad-soft", "--surface"],
  ["accent badge text", "--accent-text", "--accent-soft", "--surface"],
  ["ink tile headline", "--tile-ink-fg", "--tile-ink-bg"],
  ["ink tile secondary text", "--tile-ink-muted", "--tile-ink-bg"],
];

const light = tokens(ruleBody(":root {"));
const dark = tokens(ruleBody('[data-theme="dark"] {'));

describe.each([
  ["light", light],
  ["dark", dark],
])("%s theme", (_name, palette) => {
  it("keeps every text/background pair at WCAG AA or better (>= 4.5:1)", () => {
    for (const [label, fg, bg, base] of PAIRS) {
      const ratio = contrast(palette as Palette, fg, bg, base);
      expect(ratio, `${label}: ${fg} on ${bg} = ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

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

describe("Theme switching contract", () => {
  it("uses the same colour token names in both palettes", () => {
    const paletteOnly = (keys: string[]) => keys.filter((k) => PALETTE_PREFIXES.some((p) => k.startsWith(p))).sort();
    expect(paletteOnly(Object.keys(dark))).toEqual(paletteOnly(Object.keys(light)));
  });

  it("switches the CSS colour scheme for form controls and scrollbars", () => {
    expect(light).toBeTruthy();
    expect(css).toMatch(/:root\s*{[^}]*color-scheme:\s*light/s);
    expect(css).toMatch(/\[data-theme="dark"\]\s*{[^}]*color-scheme:\s*dark/s);
  });
});
