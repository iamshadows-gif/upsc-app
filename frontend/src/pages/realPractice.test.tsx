import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { HttpClient } from "../api/httpClient";
import { renderApp } from "../test/utils";

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

test("AI practice on an extracted article is labelled, generated on demand and reveals answers", async () => {
  const fetchStub = vi.fn(async (url: string | URL | Request) => {
    const path = String(url);
    if (path.endsWith("/real/articles/a1")) {
      return json({
        id: "a1",
        edition_id: "ed1",
        filename: "paper.pdf",
        headline: "A real candidate",
        page: 3,
        text: "Text extracted from the newspaper.",
        review_required: true,
      });
    }
    if (path.includes("/real/articles/a1/practice")) {
      return json({
        mcqs: [
          {
            question: "Which body sets the repo rate?",
            options: ["RBI MPC", "SEBI", "NITI Aayog", "Finance Commission"],
            answer: 0,
            explanation: "The Monetary Policy Committee sets it.",
          },
        ],
        mains: ["Discuss how policy rates reach borrowers."],
        model: "demo-model",
      });
    }
    return new Response("not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchStub);

  const user = userEvent.setup();
  renderApp({ client: new HttpClient("http://127.0.0.1:8000/api/v1"), route: "/article/a1" });

  expect(await screen.findByText("Text extracted from the newspaper.")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "AI practice questions" })).toBeInTheDocument();
  expect(screen.getByText("AI-generated")).toBeInTheDocument();
  // Nothing authentic is claimed on this screen.
  expect(screen.queryByText(/✓ Verified/)).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Generate questions" }));

  expect(await screen.findByText("Which body sets the repo rate?")).toBeInTheDocument();
  expect(fetchStub).toHaveBeenCalledWith(
    expect.stringContaining("/real/articles/a1/practice?language=en"),
    expect.objectContaining({ method: "POST" }),
  );

  await user.click(screen.getByRole("button", { name: "Show answer" }));
  expect(screen.getByText("A. RBI MPC")).toBeInTheDocument();
  expect(screen.getByText(/Model: demo-model/)).toBeInTheDocument();

  // Regenerating asks the server again rather than reusing stale questions.
  await user.click(screen.getByRole("button", { name: "Generate again" }));
  expect(fetchStub.mock.calls.filter(([url]) => String(url).includes("/practice")).length).toBe(2);
});
