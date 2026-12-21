import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { HttpClient } from "../api/httpClient";
import { renderApp } from "../test/utils";

afterEach(() => vi.unstubAllGlobals());

test("real edition opens extracted candidate with source page and no demo features", async () => {
  const fetchStub = vi.fn(async (url: string | URL | Request) => {
    const path = String(url);
    const data = path.endsWith("/real/editions") ? { items: [{ id: "ed1", filename: "paper.pdf", candidate_count: 1 }] }
      : path.endsWith("/real/editions/ed1") ? { id: "ed1", filename: "paper.pdf", excluded_advertisements: 0, candidates: [{ id: "a1", headline: "A real candidate", page: 3 }] }
      : path.endsWith("/real/articles/a1") ? { id: "a1", edition_id: "ed1", filename: "paper.pdf", headline: "A real candidate", page: 3, text: "Text extracted from the newspaper.", review_required: true }
      : null;
    return new Response(JSON.stringify(data), { status: data ? 200 : 404 });
  });
  vi.stubGlobal("fetch", fetchStub);
  const user = userEvent.setup();
  renderApp({ client: new HttpClient("http://127.0.0.1:8000/api/v1") });
  expect(await screen.findByText("paper.pdf")).toBeInTheDocument();
  await user.click(screen.getByRole("link", { name: "Open" }));
  expect(await screen.findByText("A real candidate")).toBeInTheDocument();
  expect(screen.getByText(/may contain errors, ads or mixed text/)).toBeInTheDocument();
  await user.click(screen.getByText("A real candidate"));
  expect(await screen.findByText("Text extracted from the newspaper.")).toBeInTheDocument();
  expect(screen.getByText(/PDF page 3/)).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /practice/i })).not.toBeInTheDocument();
});
