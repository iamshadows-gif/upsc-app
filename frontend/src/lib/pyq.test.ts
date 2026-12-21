import { describe, expect, it } from "vitest";
import { syntheticVerifiedPyqs } from "../mocks/syntheticPyqs";
import type { PYQ, Source } from "../types/api";
import { citationHref, displayableKey, isDisplayableVerified, isSafeUrl, splitPyqs } from "./pyq";

const [verified] = syntheticVerifiedPyqs("a");

describe("PYQ rules", () => {
  it("never shows unverified records as verified", () => {
    const unverified: PYQ = { ...verified, id: "u", verified: false };
    const { verified: shown, withheld } = splitPyqs([verified, unverified]);
    expect(shown.map((p) => p.id)).toEqual([verified.id]);
    expect(withheld).toBe(1);
  });

  it("requires a traceable source", () => {
    expect(isDisplayableVerified({ ...verified, source: { ...verified.source, page: 0 } })).toBe(false);
    expect(isDisplayableVerified({ ...verified, source: { ...verified.source, title: " " } })).toBe(false);
    expect(isDisplayableVerified({ ...verified, source: null as unknown as Source })).toBe(false);
    expect(isDisplayableVerified(verified)).toBe(true);
  });

  it("shows an official key only with its own source", () => {
    expect(displayableKey(verified)?.key).toBe("b");
    expect(displayableKey({ ...verified, key_source: null })).toBeNull();
    expect(displayableKey({ ...verified, official_key: null })).toBeNull();
    expect(displayableKey({ ...verified, official_key: "" })).toBeNull();
  });

  it("builds page-specific citation links only when a URL exists", () => {
    const base: Source = { id: "s", kind: "k", title: "t", page: 6, url: "https://x.test/p.pdf" };
    expect(citationHref(base)).toBe("https://x.test/p.pdf#page=6");
    expect(citationHref({ ...base, url: "https://x.test/p.pdf#page=2" })).toBe("https://x.test/p.pdf#page=2");
    expect(citationHref({ ...base, url: "https://x.test/article" })).toBe("https://x.test/article");
    expect(citationHref({ ...base, url: null })).toBeNull();
  });

  it("only links http(s) and relative URLs", () => {
    expect(isSafeUrl("https://a.test/x")).toBe(true);
    expect(isSafeUrl("./samples/demo.pdf#page=3")).toBe(true);
    expect(isSafeUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeUrl("data:text/html,hi")).toBe(false);
  });
});
