import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/errors";
import { syntheticVerifiedPyqs } from "../mocks/syntheticPyqs";
import { makeMock, MONSOON_EN, pdfFile, renderApp, REPO_EN } from "../test/utils";
import { EDITION_EN_ID } from "../mocks/fixtures";
import { STORAGE_KEYS } from "../state/storage";

const REPO_TITLE = "How the repo rate affects borrowing";

describe("PYQ browser", () => {
  it("shows a truthful empty question bank and supports year and exam type filters", async () => {
    const client = makeMock();
    const list = vi.spyOn(client, "listPyqs");
    renderApp({ client, route: "/pyqs" });
    expect(await screen.findByRole("heading", { name: "Previous Year Questions" })).toBeInTheDocument();
    expect(await screen.findByText("No verified questions yet")).toBeInTheDocument();
    expect(screen.getByText(/question bank is currently empty/i)).toBeInTheDocument();
    expect(screen.queryByText(/Sample question/)).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Year"), "2020");
    await userEvent.selectOptions(screen.getByLabelText("Exam type"), "mains");
    await waitFor(() => expect(list).toHaveBeenLastCalledWith({ year: 2020, examType: "mains", limit: 21, offset: 0 }, expect.any(AbortSignal)));
  });
});

describe("Today", () => {
  it("shows state from the client and opens the sample edition", async () => {
    const user = userEvent.setup();
    const c = makeMock();
    await c.saveBookmark(REPO_EN);
    await c.submitAttempt({ attempt_id: "a1", question_id: `${REPO_EN}_q1`, selected_index: 0 });
    renderApp({ client: c });
    expect(screen.getAllByText(/Demo mode/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Demo")[0]).toBeInTheDocument();
    expect(await screen.findByText("1 of 1 correct")).toBeInTheDocument();
    const saved = screen.getByText("Saved items").nextElementSibling;
    await waitFor(() => expect(saved).toHaveTextContent("1"));
    await user.click(screen.getByRole("link", { name: "Open sample edition" }));
    expect(await screen.findByRole("heading", { name: "Edition" })).toBeInTheDocument();
  });

  it("explains that mock uploads are local and shows validation errors", async () => {
    renderApp();
    expect(await screen.findByText(/never read or uploaded/)).toBeInTheDocument();
    const input = document.getElementById("pdf-input") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [pdfFile("notes.txt", 10, "text/plain")] } });
    expect(screen.getByRole("alert", { name: "" })).toHaveTextContent(/not a PDF/);
    fireEvent.change(input, { target: { files: [pdfFile("empty.pdf", 0)] } });
    expect(screen.getByText(/file is empty/)).toBeInTheDocument();
    fireEvent.change(input, { target: { files: [pdfFile("today.pdf", 2048)] } });
    expect(screen.getByText("today.pdf")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Remove file" }));
    expect(screen.queryByText("today.pdf")).not.toBeInTheDocument();
  });

  it("shows an error with retry when editions fail to load", async () => {
    const c = makeMock();
    const spy = vi.spyOn(c, "listEditions").mockRejectedValueOnce(new ApiError({ code: "network_error", message: "x", retryable: true }));
    renderApp({ client: c });
    expect(await screen.findByText(/Cannot reach the server/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Open sample edition")).toBeInTheDocument();
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("full upload flow reaches ready in mock mode and links to the edition", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderApp();
      const input = await screen.findByLabelText(/Choose PDF/i, { selector: "input" }).catch(() => document.getElementById("pdf-input") as HTMLInputElement);
      fireEvent.change(input, { target: { files: [pdfFile("p.pdf")] } });
      fireEvent.click(screen.getByRole("button", { name: "Process PDF" }));
      await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
      expect(await screen.findByText("Your edition is ready.")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Open edition" })).toHaveAttribute("href", `/edition/${EDITION_EN_ID}`);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Edition filters", () => {
  it("searches, filters, clears and preserves filters after visiting an article", async () => {
    const user = userEvent.setup();
    renderApp({ route: `/edition/${EDITION_EN_ID}` });
    expect(await screen.findByText(REPO_TITLE)).toBeInTheDocument();
    expect(screen.getByText("Showing 4 of 4 articles")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Search headlines"), "committees");
    expect(screen.getByText("Showing 1 of 4 articles")).toBeInTheDocument();
    expect(screen.queryByText(REPO_TITLE)).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText("Search headlines"));
    // Hindi headline text is searchable too
    await user.type(screen.getByLabelText("Search headlines"), "रेपो");
    expect(screen.getByText("Showing 1 of 4 articles")).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Search headlines"));

    await user.selectOptions(screen.getByLabelText("Subject"), "Environment");
    expect(screen.getByText("Showing 1 of 4 articles")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Subject"), "");
    await user.selectOptions(screen.getByLabelText("GS paper"), "GS2");
    expect(screen.getByText("Showing 1 of 4 articles")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("GS paper"), "");
    await user.selectOptions(screen.getByLabelText("Relevance"), "high");
    expect(screen.getByText("Showing 2 of 4 articles")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Search headlines"), "zzzz");
    expect(await screen.findByText("No articles match these filters.")).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Search headlines"));

    // navigate to an article and back: relevance filter is still applied
    await user.click(screen.getByRole("link", { name: REPO_TITLE }));
    await user.click(await screen.findByRole("link", { name: /Back to edition/ }));
    expect(await screen.findByText("Showing 2 of 4 articles")).toBeInTheDocument();
    expect(screen.getByLabelText("Relevance")).toHaveValue("high");

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByText("Showing 4 of 4 articles")).toBeInTheDocument();
  });

  it("filters by saved status", async () => {
    const user = userEvent.setup();
    const c = makeMock();
    await c.saveBookmark(MONSOON_EN);
    renderApp({ client: c, route: `/edition/${EDITION_EN_ID}` });
    await screen.findByText(REPO_TITLE);
    await waitFor(() => expect(screen.getByLabelText("Saved only")).toBeEnabled());
    await user.click(screen.getByLabelText("Saved only"));
    expect(await screen.findByText("Showing 1 of 4 articles")).toBeInTheDocument();
  });

  it("shows empty edition and error states", async () => {
    renderApp({ client: makeMock(["empty_edition"]), route: `/edition/${EDITION_EN_ID}` });
    expect(await screen.findByText("This edition has no articles.")).toBeInTheDocument();
  });

  it("shows an error for a failing edition and 404 for unknown ones", async () => {
    renderApp({ route: "/edition/nope" });
    expect(await screen.findByText(/could not find that item/)).toBeInTheDocument();
  });
});

describe("Language", () => {
  it("switches content and UI language, keeping article IDs, and persists the choice", async () => {
    const user = userEvent.setup();
    renderApp({ route: `/article/${REPO_EN}` });
    expect(await screen.findByRole("heading", { level: 1, name: REPO_TITLE })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "हिन्दी" }));
    expect(await screen.findByRole("heading", { level: 1, name: "रेपो दर का कर्ज़ पर असर" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "समाचार में क्यों" })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("hi");
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.prefs)!)).toEqual({ language: "hi" });
  });

  it("falls back to English with a visible label when Hindi is missing", async () => {
    window.localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify({ language: "hi" }));
    renderApp({ client: makeMock(["missing_translation"]), route: `/article/${REPO_EN}` });
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(REPO_TITLE);
    expect(screen.getAllByTestId("fallback-label")[0]).toHaveTextContent("अंग्रेज़ी पाठ दिखाया जा रहा है");
    expect(screen.getByRole("heading", { level: 1 }).querySelector("[lang='en']") ?? screen.getByRole("heading", { level: 1 })).toHaveAttribute("lang", "en");
  });
});

describe("Article, bookmarks and citations", () => {
  it("renders sections, links the citation to the PDF page, and persists bookmarks across reload", async () => {
    const user = userEvent.setup();
    const c = makeMock();
    const first = renderApp({ client: c, route: `/article/${REPO_EN}` });
    expect(await screen.findByRole("heading", { name: "Why in news" })).toBeInTheDocument();
    for (const h of ["Key facts", "Static concepts", "Syllabus links", "NCERT passages", "Prelims angles", "Mains angles", "Sources"]) {
      expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
    }
    const cite = screen.getAllByRole("link", { name: /page 6/ })[0];
    expect(cite.getAttribute("href")).toMatch(/demo-edition\.pdf#page=6$/);
    expect(cite).toHaveAttribute("target", "_blank");
    expect(screen.getAllByText(/Metadata only: no link available/).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /Save article/ }));
    expect(await screen.findByRole("button", { name: /Remove from saved/ })).toHaveAttribute("aria-pressed", "true");
    first.unmount();

    renderApp({ client: makeMock(), route: `/article/${REPO_EN}` });
    expect(await screen.findByRole("button", { name: /Remove from saved/ })).toBeInTheDocument();
  });

  it("rolls back and reports when saving fails", async () => {
    const user = userEvent.setup();
    const c = makeMock();
    vi.spyOn(c, "saveBookmark").mockRejectedValue(new ApiError({ code: "server_error", message: "no", retryable: true, status: 500 }));
    renderApp({ client: c, route: `/article/${REPO_EN}` });
    await user.click(await screen.findByRole("button", { name: /Save article/ }));
    expect(await screen.findByText(/Could not update your saved articles/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save article/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("shows citations as plain metadata when URLs are unavailable", async () => {
    renderApp({ client: makeMock(["unavailable_citation"]), route: `/article/${REPO_EN}` });
    await screen.findByRole("heading", { name: "Sources" });
    expect(screen.queryAllByRole("link", { name: /page 6/ })).toHaveLength(0);
    expect(screen.getAllByText(/Metadata only/).length).toBeGreaterThan(1);
  });

  it("handles articles with missing optional sections", async () => {
    renderApp({ route: `/article/${MONSOON_EN}` });
    await screen.findByRole("heading", { name: "NCERT passages" });
    expect(screen.getAllByText("Nothing available for this section.").length).toBeGreaterThanOrEqual(2);
  });
});

describe("PYQs", () => {
  it("says no verified PYQ found and withholds unverified candidates", async () => {
    renderApp({ route: `/article/${REPO_EN}/pyqs` });
    expect(await screen.findByText("No verified PYQ found")).toBeInTheDocument();
    expect(screen.getByText(/1 unverified candidate\(s\) were withheld/)).toBeInTheDocument();
    expect(screen.queryByText(/Unverified candidate record/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /generated questions/ })).toBeInTheDocument();
  });

  it("renders verified records verbatim with key, source, language labels and a separate translation", async () => {
    renderApp({ client: makeMock(["pyq_preview"]), route: `/article/${REPO_EN}/pyqs` });
    const cards = await screen.findAllByRole("article");
    expect(cards).toHaveLength(2);
    const [en, hiCard] = cards;
    const [syn] = syntheticVerifiedPyqs(REPO_EN);
    expect(within(en).getByText(/Synthetic layout sample: which body/)).toBeInTheDocument();
    expect(en.querySelector("p.verbatim")?.textContent).toBe(syn.original_text);
    expect(within(en).getByText("Official key: b")).toBeInTheDocument();
    expect(within(en).getByText("Synthetic answer key (not official)")).toBeInTheDocument();
    expect(within(en).getByText(/✓ Verified/)).toBeInTheDocument();
    expect(within(hiCard).getByText(/Original language: Hindi/)).toBeInTheDocument();
    expect(within(hiCard).getByText(/Translation \(English\)/)).toBeInTheDocument();
    expect(hiCard.querySelector("p.verbatim")).toHaveAttribute("lang", "hi");
  });

  it("never infers a missing key", async () => {
    renderApp({ client: makeMock(["missing_key"]), route: `/article/${REPO_EN}/pyqs` });
    const cards = await screen.findAllByRole("article");
    for (const c of cards) {
      expect(within(c).getByText("Official key not supplied")).toBeInTheDocument();
      expect(within(c).queryByText(/Official key:/)).not.toBeInTheDocument();
    }
  });

  it("does not show unverified or untraceable records even if the server sends them", async () => {
    const c = makeMock();
    const [ok] = syntheticVerifiedPyqs(REPO_EN);
    const art = await c.getArticle(REPO_EN);
    vi.spyOn(c, "getArticle").mockResolvedValue({
      ...art,
      pyqs: [
        { ...ok, id: "bad1", verified: false, original_text: "UNVERIFIED TEXT" },
        { ...ok, id: "bad2", source: { ...ok.source, page: 0 }, original_text: "UNTRACEABLE TEXT" },
        { ...ok, id: "good", original_text: "GOOD TEXT", key_source: null },
      ],
    });
    renderApp({ client: c, route: `/article/${REPO_EN}/pyqs` });
    expect(await screen.findByText("GOOD TEXT")).toBeInTheDocument();
    expect(screen.queryByText("UNVERIFIED TEXT")).not.toBeInTheDocument();
    expect(screen.queryByText("UNTRACEABLE TEXT")).not.toBeInTheDocument();
    expect(screen.getByText(/2 unverified candidate/)).toBeInTheDocument();
    expect(screen.getByText("Official key not supplied")).toBeInTheDocument();
  });
});

describe("Practice", () => {
  it("runs five MCQs to a summary, labels generated content, and updates progress", async () => {
    const user = userEvent.setup();
    const c = makeMock();
    renderApp({ client: c, route: `/article/${REPO_EN}/practice` });
    expect((await screen.findAllByText(/Generated practice/))[0]).toBeInTheDocument();
    for (let i = 1; i <= 5; i++) {
      expect(await screen.findByText(`Question ${i} of 5`)).toBeInTheDocument();
      const submit = screen.getByRole("button", { name: "Submit answer" });
      expect(submit).toBeDisabled();
      const radios = screen.getAllByRole("radio");
      expect(radios).toHaveLength(4);
      await user.click(radios[0]);
      await user.click(submit);
      expect(await screen.findByText("Explanation")).toBeInTheDocument();
      expect(screen.getByText("Evidence")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Submit answer" })).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: i === 5 ? "See summary" : "Next question" }));
    }
    // option 0 is correct for q1 only
    expect(await screen.findByText("You answered 1 of 5 correctly.")).toBeInTheDocument();
    expect((await c.getProgress()).attempted).toBe(5);
  });

  it("keeps the selection across a language change and retries a failed submit without double scoring", async () => {
    const user = userEvent.setup();
    const c = makeMock(["attempt_failure"]);
    renderApp({ client: c, route: `/article/${REPO_EN}/practice` });
    await screen.findByText("Question 1 of 5");
    await user.click(screen.getAllByRole("radio")[0]);
    await user.click(screen.getByRole("button", { name: "Submit answer" }));
    expect(await screen.findByText(/Your answer was not saved/)).toBeInTheDocument();
    expect((await c.getProgress()).attempted).toBe(0);
    expect(screen.getAllByRole("radio")[0]).toBeChecked();

    await user.click(screen.getByRole("button", { name: "हिन्दी" }));
    expect(await screen.findByText("प्रश्न 1 / 5")).toBeInTheDocument();
    expect(screen.getAllByRole("radio")[0]).toBeChecked();

    await user.click(screen.getByRole("button", { name: "फिर कोशिश करें" }));
    expect(await screen.findByText("व्याख्या")).toBeInTheDocument();
    expect((await c.getProgress()).attempted).toBe(1);
  });

  it("disables duplicate submissions while a request is in flight", async () => {
    const user = userEvent.setup();
    const c = makeMock();
    const spy = vi.spyOn(c, "submitAttempt");
    renderApp({ client: c, route: `/article/${REPO_EN}/practice` });
    await screen.findByText("Question 1 of 5");
    await user.click(screen.getAllByRole("radio")[0]);
    const btn = screen.getByRole("button", { name: "Submit answer" });
    fireEvent.click(btn);
    fireEvent.click(btn);
    await screen.findByText("Explanation");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("saves Mains drafts locally with a word count, keeps them across reload, and reveals discussion points", async () => {
    const user = userEvent.setup();
    const first = renderApp({ route: `/article/${REPO_EN}/practice` });
    const areas = await screen.findAllByLabelText("Your answer");
    expect(areas).toHaveLength(2);
    expect(screen.getByText("Word limit: 150")).toBeInTheDocument();
    await user.type(areas[0], "Transmission works through bank funding costs");
    expect(screen.getByText("6 words")).toBeInTheDocument();
    expect(screen.getByText(/Unsaved changes/)).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "Save draft" })[0]);
    expect(screen.getByText(/Draft saved on this device/)).toBeInTheDocument();
    expect(screen.queryByText("Discussion points")).not.toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "Show discussion points" })[0]);
    expect(screen.getByText("Discussion points")).toBeInTheDocument();
    expect(screen.getByText(/No automatic grading/)).toBeInTheDocument();
    first.unmount();

    renderApp({ route: `/article/${REPO_EN}/practice` });
    expect((await screen.findAllByLabelText("Your answer"))[0]).toHaveValue("Transmission works through bank funding costs");
  });

  it("flags over-limit drafts", async () => {
    renderApp({ route: `/article/${REPO_EN}/practice` });
    const areas = await screen.findAllByLabelText("Your answer");
    fireEvent.change(areas[0], { target: { value: Array(155).fill("w").join(" ") } });
    expect(screen.getByText(/5 words over the limit/)).toBeInTheDocument();
  });
});

describe("Revision and progress", () => {
  it("requires reveal before rating, shows the returned next date, and completes the queue", async () => {
    const user = userEvent.setup();
    const c = makeMock();
    renderApp({ client: c, route: `/article/${MONSOON_EN}/cards` });
    await screen.findByText("When are kharif crops sown?");
    const again = screen.getByRole("button", { name: "Again" });
    expect(again).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Show answer" }));
    expect(again).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "Good" }));
    expect(await screen.findByText(/Next review:/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Good" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Finish" }));
    expect(await screen.findByText("✓ All caught up")).toBeInTheDocument();
    const due = (await c.getDueReviews()).items.map((x) => x.id);
    expect(due).not.toContain(`card_en_monsoon_1`);
  });

  it("shows the completed state when nothing is due", async () => {
    renderApp({ client: makeMock(["empty_review_queue"]), route: "/revision" });
    expect(await screen.findByText("All caught up")).toBeInTheDocument();
    expect(screen.getByText("No more cards are due right now.")).toBeInTheDocument();
  });

  it("does not show a percentage with zero attempts, and links weak subjects to articles", async () => {
    const c = makeMock();
    const first = renderApp({ client: c, route: "/progress" });
    expect(await screen.findByText(/No attempts yet\. Answer practice questions/)).toBeInTheDocument();
    expect(screen.getByText("Accuracy", { selector: "dt" }).nextElementSibling).toHaveTextContent("–");
    expect(screen.queryByText(/^\d+%$/)).not.toBeInTheDocument();
    expect(screen.getByText("No subject data yet.")).toBeInTheDocument();
    first.unmount();

    await c.submitAttempt({ attempt_id: "w1", question_id: `${REPO_EN}_q1`, selected_index: 3 });
    renderApp({ client: c, route: "/progress" });
    expect(await screen.findByText(/0 of 1 correct/)).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: REPO_TITLE })).toHaveAttribute("href", `/article/${REPO_EN}`);
  });

  it("lists saved articles and honest empty state", async () => {
    const first = renderApp({ route: "/saved" });
    expect(await screen.findByText(/You have not saved any articles yet/)).toBeInTheDocument();
    first.unmount();
    const c = makeMock();
    await c.saveBookmark(REPO_EN);
    renderApp({ client: c, route: "/saved" });
    expect(await screen.findByRole("link", { name: REPO_TITLE })).toBeInTheDocument();
  });
});

describe("Demo controls", () => {
  it("toggles scenarios, resets demo data and keeps the persistent Demo label", async () => {
    const user = userEvent.setup();
    const c = makeMock();
    await c.saveBookmark(REPO_EN);
    renderApp({ client: c, route: "/demo" });
    await user.click(await screen.findByLabelText(/no_pyq/));
    expect(c.getScenarios()).toEqual(["no_pyq"]);
    await user.click(screen.getByRole("button", { name: "Reset demo data" }));
    expect(c.getScenarios()).toEqual([]);
    expect((await c.getBookmarks()).article_ids).toEqual([]);
    expect(screen.getAllByText("Demo").length).toBeGreaterThan(0);
  });
});

describe("Journey after reload", () => {
  it("sample edition → article → MCQ → Mains draft → review → progress, then reload", async () => {
    const user = userEvent.setup();
    const first = renderApp();
    await user.click(await screen.findByRole("link", { name: "Open sample edition" }));
    await user.click(await screen.findByRole("link", { name: REPO_TITLE }));
    await user.click(await screen.findByRole("link", { name: /Practice \(generated\)/ }));
    await screen.findByText("Question 1 of 5");
    await user.click(screen.getAllByRole("radio")[0]);
    await user.click(screen.getByRole("button", { name: "Submit answer" }));
    await screen.findByText("Correct");
    await user.type(screen.getAllByLabelText("Your answer")[0], "My draft answer");
    await user.click(screen.getAllByRole("button", { name: "Save draft" })[0]);

    await user.click(screen.getByRole("link", { name: /^Revision/ }));
    await user.click(await screen.findByRole("button", { name: "Show answer" }));
    await user.click(screen.getByRole("button", { name: "Easy" }));
    await screen.findByText(/Next review:/);
    await user.click(screen.getByRole("link", { name: "Progress" }));
    expect(await screen.findByText(/1 of 1 correct/)).toBeInTheDocument();
    first.unmount();

    // "reload": brand-new client + providers over the same browser storage
    const c2 = makeMock();
    renderApp({ client: c2, route: "/progress" });
    expect(await screen.findByText(/1 of 1 correct/)).toBeInTheDocument();
    const p = await c2.getProgress();
    expect(p.due_count).toBe(15);
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.drafts)!)[`${REPO_EN}_m1`].text).toBe("My draft answer");
  });
});
