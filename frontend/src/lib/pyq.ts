import type { PYQ, Source } from "../types/api";

/** A source is traceable if it names itself and a 1-based page. */
export function isTraceable(source: Source | null | undefined): source is Source {
  return !!source && typeof source.id === "string" && source.id !== "" && typeof source.title === "string" &&
    source.title.trim() !== "" && Number.isInteger(source.page) && source.page >= 1;
}

/** Only records that are explicitly verified AND traceable may be shown as verified PYQs. */
export function isDisplayableVerified(p: PYQ): boolean {
  return p.verified === true && isTraceable(p.source);
}

export function splitPyqs(pyqs: PYQ[]): { verified: PYQ[]; withheld: number } {
  const verified = pyqs.filter(isDisplayableVerified);
  return { verified, withheld: pyqs.length - verified.length };
}

/** An official key is shown only if supplied together with its own traceable source. Never inferred. */
export function displayableKey(p: PYQ): { key: string; source: Source } | null {
  if (typeof p.official_key === "string" && p.official_key.trim() !== "" && isTraceable(p.key_source)) {
    return { key: p.official_key, source: p.key_source };
  }
  return null;
}

/** Link target for a citation: if the URL is a PDF without a fragment, jump to the cited page. */
export function citationHref(source: Source): string | null {
  if (!source.url) return null;
  if (source.url.includes("#")) return source.url;
  const path = source.url.split("?")[0];
  return /\.pdf$/i.test(path) ? `${source.url}#page=${source.page}` : source.url;
}

/** Only http(s) and relative URLs are ever linked; javascript:, data: etc. are shown as plain text. */
export function isSafeUrl(url: string): boolean {
  try {
    const u = new URL(url, "http://localhost/");
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}
