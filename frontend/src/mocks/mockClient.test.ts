import { describe, expect, it } from "vitest";
import { ApiError } from "../api/errors";
import { makeMock, pdfFile, REPO_EN } from "../test/utils";
import { EDITION_EN_ID } from "./fixtures";

const NOW = () => new Date("2026-03-01T10:00:00Z");

describe("MockClient", () => {
  it("serves five 4-option MCQs and two Mains prompts without answers", async () => {
    const c = makeMock();
    const p = await c.getPractice(REPO_EN);
    expect(p.mcqs).toHaveLength(5);
    expect(p.mcqs.every((q) => q.options.length === 4)).toBe(true);
    expect(p.mains).toHaveLength(2);
    const raw = JSON.stringify(p.mcqs);
    expect(raw).not.toMatch(/"(correct|correct_index|explanation|answer)"/);
  });

  it("has English and Hindi editions with at least three articles each", async () => {
    const c = makeMock();
    const { items } = await c.listEditions();
    expect(items.map((e) => e.language).sort()).toEqual(["en", "hi"]);
    for (const e of items) expect((await c.getEdition(e.id)).articles.length).toBeGreaterThanOrEqual(3);
    const art = await c.getArticle(REPO_EN);
    expect(art.title.en).toBe("How the repo rate affects borrowing");
    expect(art.title.hi).toBe("रेपो दर का कर्ज़ पर असर");
  });

  it("scores a repeated attempt_id only once", async () => {
    const c = makeMock();
    const req = { attempt_id: "att-1", question_id: `${REPO_EN}_q1`, selected_index: 0 };
    const a = await c.submitAttempt(req);
    const b = await c.submitAttempt(req);
    expect(b).toEqual(a);
    const p = await c.getProgress();
    expect(p.attempted).toBe(1);
    expect(p.correct).toBe(1);
    expect(p.subjects).toEqual([{ subject: "Economy", attempted: 1, correct: 1, article_ids: [REPO_EN] }]);
  });

  it("rejects invalid selections and unknown questions", async () => {
    const c = makeMock();
    await expect(c.submitAttempt({ attempt_id: "a", question_id: `${REPO_EN}_q1`, selected_index: 9 })).rejects.toMatchObject({ status: 422 });
    await expect(c.submitAttempt({ attempt_id: "b", question_id: "nope", selected_index: 0 })).rejects.toBeInstanceOf(ApiError);
  });

  it("attempt_failure fails the first try then succeeds on retry with the same id, scoring once", async () => {
    const c = makeMock(["attempt_failure"]);
    const req = { attempt_id: "att-x", question_id: `${REPO_EN}_q2`, selected_index: 2 };
    await expect(c.submitAttempt(req)).rejects.toMatchObject({ status: 503, retryable: true });
    expect((await c.getProgress()).attempted).toBe(0);
    await expect(c.submitAttempt(req)).resolves.toMatchObject({ correct: true });
    await c.submitAttempt(req);
    expect((await c.getProgress()).attempted).toBe(1);
  });

  it("persists bookmarks and attempts across client instances, and resets", async () => {
    const c1 = makeMock();
    await c1.saveBookmark(REPO_EN);
    await c1.submitAttempt({ attempt_id: "p1", question_id: `${REPO_EN}_q1`, selected_index: 1 });
    const c2 = makeMock();
    expect((await c2.getBookmarks()).article_ids).toEqual([REPO_EN]);
    expect((await c2.getProgress()).attempted).toBe(1);
    await c2.removeBookmark(REPO_EN);
    expect((await c2.getBookmarks()).article_ids).toEqual([]);
    c2.resetDemo();
    expect((await makeMock().getProgress()).attempted).toBe(0);
  });

  it("schedules reviews deterministically and is idempotent per review_id", async () => {
    const c = makeMock([], NOW);
    const before = await c.getProgress();
    const { items } = await c.getDueReviews();
    expect(items.length).toBe(before.due_count);
    const first = items[0];
    const r = await c.submitReview({ review_id: "r1", card_id: first.id, rating: "good" });
    expect(r.next_due_at).toBe("2026-03-05T10:00:00.000Z");
    expect(await c.submitReview({ review_id: "r1", card_id: first.id, rating: "easy" })).toEqual(r);
    expect((await c.getProgress()).due_count).toBe(before.due_count - 1);
    await expect(c.submitReview({ review_id: "r2", card_id: "missing", rating: "good" })).rejects.toMatchObject({ status: 404 });
  });

  it("runs the job lifecycle: queued, processing, ready", async () => {
    const c = makeMock();
    const { job_id } = await c.createEdition(pdfFile(), "en");
    const statuses: string[] = [];
    for (let i = 0; i < 4; i++) statuses.push((await c.getJob(job_id)).status);
    expect(statuses).toEqual(["queued", "processing", "processing", "ready"]);
    expect((await c.getJob(job_id)).edition_id).toBe(EDITION_EN_ID);
  });

  it("upload_failure and stuck_job scenarios", async () => {
    const f = makeMock(["upload_failure"]);
    const { job_id } = await f.createEdition(pdfFile(), "en");
    await f.getJob(job_id);
    expect(await f.getJob(job_id)).toMatchObject({ status: "failed", error: { retryable: true } });
    const s = makeMock(["stuck_job"]);
    const j = await s.createEdition(pdfFile(), "en");
    for (let i = 0; i < 30; i++) expect((await s.getJob(j.job_id)).status).not.toBe("ready");
  });

  it("applies content scenarios", async () => {
    expect((await makeMock(["empty_edition"]).getEdition(EDITION_EN_ID)).articles).toEqual([]);
    expect((await makeMock(["no_pyq"]).getArticle(REPO_EN)).pyqs).toEqual([]);
    const base = await makeMock().getArticle(REPO_EN);
    expect(base.pyqs.every((p) => !p.verified)).toBe(true);
    const preview = await makeMock(["pyq_preview"]).getArticle(REPO_EN);
    expect(preview.pyqs.filter((p) => p.verified && p.official_key && p.key_source)).toHaveLength(2);
    const nokey = await makeMock(["missing_key"]).getArticle(REPO_EN);
    expect(nokey.pyqs.filter((p) => p.verified).every((p) => p.official_key === null && p.key_source === null)).toBe(true);
    const nocite = await makeMock(["unavailable_citation"]).getArticle(REPO_EN);
    expect(nocite.sources.every((s) => s.url === null)).toBe(true);
    expect(nocite.source.url).toBeNull();
    const nohi = await makeMock(["missing_translation"]).getArticle(REPO_EN);
    expect(nohi.title).toEqual({ en: "How the repo rate affects borrowing" });
    expect(nohi.facts.every((f) => f.hi === undefined)).toBe(true);
    const c = makeMock(["empty_review_queue"]);
    expect((await c.getDueReviews()).items).toEqual([]);
    expect((await c.getProgress()).due_count).toBe(0);
  });

  it("answers carry no hidden state in article payloads", async () => {
    const a = await makeMock().getArticle(REPO_EN);
    expect(JSON.stringify(a)).not.toMatch(/correct_index/);
  });
});
