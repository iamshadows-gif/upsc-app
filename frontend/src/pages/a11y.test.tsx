import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EDITION_EN_ID } from "../mocks/fixtures";
import { makeMock, renderApp, REPO_EN, setViewport } from "../test/utils";

const ROUTES = [
  "/",
  "/pyqs",
  `/edition/${EDITION_EN_ID}`,
  `/article/${REPO_EN}`,
  `/article/${REPO_EN}/pyqs`,
  `/article/${REPO_EN}/practice`,
  `/article/${REPO_EN}/cards`,
  "/revision",
  "/progress",
  "/saved",
  "/demo",
];

function accessibleName(el: Element): string {
  const label = el.getAttribute("aria-label")?.trim();
  if (label) return label;
  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    const target = document.getElementById(labelledBy);
    if (target?.textContent?.trim()) return target.textContent.trim();
  }
  return (el.textContent ?? "").replace(/\s+/g, " ").trim();
}

describe.each([
  ["phone", 375],
  ["desktop", 1440],
])("Accessibility structure at %s width", (_label, width) => {
  it("has one h1, one nav landmark, unique ids and named controls on every screen", async () => {
    setViewport(width as number);

    for (const route of ROUTES) {
      const view = renderApp({ client: makeMock(), route });
      await screen.findByRole("heading", { level: 1 });

      expect(screen.getAllByRole("heading", { level: 1 }), `${route} h1`).toHaveLength(1);
      expect(screen.getAllByRole("navigation", { name: "Main navigation" }), `${route} nav`).toHaveLength(1);

      const ids = [...document.querySelectorAll<HTMLElement>("[id]")].map((el) => el.id);
      expect(new Set(ids).size, `${route} duplicate ids: ${ids.join(", ")}`).toBe(ids.length);

      for (const el of document.querySelectorAll("button, a[href]")) {
        expect(accessibleName(el), `${route}: ${el.outerHTML.slice(0, 120)}`).not.toBe("");
      }

      for (const input of document.querySelectorAll("input, select, textarea")) {
        const id = input.getAttribute("id") ?? "";
        const labelled =
          !!input.getAttribute("aria-label") ||
          !!input.closest("label") ||
          (!!id && !!document.querySelector(`label[for="${CSS.escape(id)}"]`));
        expect(labelled, `${route}: unlabelled ${input.tagName}`).toBe(true);
      }

      view.unmount();
    }
  });
});
