import type { StudyClient } from "../api/studyClient";
import { ApiError, abortError } from "../api/errors";
import type {
  Article,
  ArticleSummary,
  AttemptRequest,
  AttemptResult,
  Card,
  Edition,
  EditionDetail,
  Job,
  Lang,
  PracticeSet,
  Progress,
  PYQList,
  PYQRecord,
  Rating,
  ReviewRequest,
  ReviewResult,
} from "../types/api";
import {
  ANSWER_KEY,
  ARTICLES,
  ARTICLE_ORDER,
  EDITIONS,
  EDITION_EN_ID,
  PRACTICE,
  QUESTION_META,
} from "./fixtures";
import { SCENARIO_IDS, SCENARIO_STORAGE_KEY, isScenarioId, type ScenarioId } from "./scenarios";
import { syntheticVerifiedPyqs } from "./syntheticPyqs";

export const MOCK_STATE_KEY = "upsc.v1.mock.state";

interface StoredAttempt {
  question_id: string;
  selected_index: number;
  result: AttemptResult;
}

interface MockState {
  attempts: Record<string, StoredAttempt>;
  bookmarks: string[];
  /** review_id → stored result (idempotent retries) */
  reviews: Record<string, { card_id: string; rating: Rating; next_due_at: string }>;
  /** card_id → current due_at override */
  cardDue: Record<string, string>;
}

const emptyState = (): MockState => ({ attempts: {}, bookmarks: [], reviews: {}, cardDue: {} });

/** Fixed, deterministic spacing per rating, in days. Mock-only; HTTP mode uses the server's dates. */
const REVIEW_INTERVAL_DAYS: Record<Rating, number> = { again: 1, hard: 2, good: 4, easy: 7 };

interface JobRecord {
  polls: number;
  scenarios: ScenarioId[];
  studyLanguage: Lang;
}

export interface MockOptions {
  storage?: Storage;
  /** Simulated latency per call. Tests pass 0. */
  latencyMs?: number;
  now?: () => Date;
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function stripHindi(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripHindi);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj);
    const isText = keys.length > 0 && keys.every((k) => (k === "en" || k === "hi") && typeof obj[k] === "string");
    if (isText) {
      const { en } = obj;
      return en === undefined ? obj : { en };
    }
    return Object.fromEntries(keys.map((k) => [k, stripHindi(obj[k])]));
  }
  return value;
}

function nullUrls(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(nullUrls);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(obj)) out[k] = k === "url" ? null : nullUrls(obj[k]);
    return out;
  }
  return value;
}

function summarize(a: Article): ArticleSummary {
  return {
    id: a.id,
    edition_id: a.edition_id,
    title: a.title,
    subject: a.subject,
    gs_papers: a.gs_papers,
    topic: a.topic,
    relevance: a.relevance,
    reason: a.reason,
    source: a.source,
  };
}

export class MockClient implements StudyClient {
  readonly mode = "mock" as const;
  private readonly storage: Storage;
  private readonly latency: number;
  private readonly now: () => Date;
  private jobs = new Map<string, JobRecord>();
  private jobSeq = 0;
  /** attempt_ids that already got their one simulated failure */
  private failedOnce = new Set<string>();

  constructor(opts: MockOptions = {}) {
    this.storage = opts.storage ?? window.localStorage;
    this.latency = opts.latencyMs ?? 180;
    this.now = opts.now ?? (() => new Date());
  }

  // ---- demo controls (not part of StudyClient) -------------------------------------------
  getScenarios(): ScenarioId[] {
    try {
      const raw = this.storage.getItem(SCENARIO_STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter(isScenarioId) : [];
    } catch {
      return [];
    }
  }

  setScenarios(ids: ScenarioId[]): void {
    this.storage.setItem(SCENARIO_STORAGE_KEY, JSON.stringify(SCENARIO_IDS.filter((s) => ids.includes(s))));
  }

  /** Clears attempts, bookmarks, review state, in-memory jobs and scenarios. Keeps language preference and drafts. */
  resetDemo(): void {
    this.storage.removeItem(MOCK_STATE_KEY);
    this.storage.removeItem(SCENARIO_STORAGE_KEY);
    this.jobs.clear();
    this.failedOnce.clear();
  }

  // ---- internals --------------------------------------------------------------------------
  private has(s: ScenarioId): boolean {
    return this.getScenarios().includes(s);
  }

  private load(): MockState {
    try {
      const raw = this.storage.getItem(MOCK_STATE_KEY);
      if (!raw) return emptyState();
      const p = JSON.parse(raw) as Partial<MockState>;
      return { ...emptyState(), ...p };
    } catch {
      return emptyState();
    }
  }

  private save(s: MockState): void {
    this.storage.setItem(MOCK_STATE_KEY, JSON.stringify(s));
  }

  private async wait(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) throw abortError();
    if (this.latency <= 0) return;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, this.latency);
      const onAbort = () => {
        clearTimeout(timer);
        reject(abortError());
      };
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }

  /** Applies scenario-driven transformations to any outgoing localized/source payload. */
  private shape<T>(payload: T): T {
    let out: unknown = clone(payload);
    if (this.has("missing_translation")) out = stripHindi(out);
    if (this.has("unavailable_citation")) out = nullUrls(out);
    return out as T;
  }

  private dueAt(card: Card, state: MockState): string {
    return state.cardDue[card.id] ?? card.due_at;
  }

  private allCards(): Card[] {
    return Object.values(ARTICLES).flatMap((a) => a.cards);
  }

  private dueCards(state: MockState): Card[] {
    if (this.has("empty_review_queue")) return [];
    const now = this.now().getTime();
    // English-edition cards first, deterministic order, due only.
    return this.allCards().filter((c) => Date.parse(this.dueAt(c, state)) <= now);
  }

  // ---- StudyClient ------------------------------------------------------------------------
  async createEdition(file: File, studyLanguage: Lang, signal?: AbortSignal): Promise<{ job_id: string }> {
    await this.wait(signal);
    // The file is deliberately never read: nothing is analysed or stored in mock mode.
    if (!file || file.size === 0) {
      throw new ApiError({ code: "invalid_file", message: "Empty file", retryable: false, status: 422 });
    }
    const job_id = `job_mock_${++this.jobSeq}`;
    this.jobs.set(job_id, { polls: 0, scenarios: this.getScenarios(), studyLanguage });
    return { job_id };
  }

  async getJob(jobId: string, signal?: AbortSignal): Promise<Job> {
    await this.wait(signal);
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new ApiError({ code: "not_found", message: "Unknown job (mock jobs do not survive a reload)", retryable: false, status: 404 });
    }
    job.polls += 1;
    const slow = job.scenarios.includes("slow_job");
    const total = slow ? 20 : 4;
    if (job.scenarios.includes("upload_failure") && job.polls >= 2) {
      return {
        status: "failed",
        stage: "extraction",
        progress: null,
        edition_id: null,
        error: { code: "extraction_failed", message: "Demo scenario: text extraction failed.", retryable: true },
      };
    }
    if (job.scenarios.includes("stuck_job")) {
      return { status: "processing", stage: "extracting_text", progress: 40, edition_id: null, error: null };
    }
    if (job.polls === 1) return { status: "queued", stage: "queued", progress: 0, edition_id: null, error: null };
    if (job.polls >= total) {
      return { status: "ready", stage: "done", progress: 100, edition_id: EDITION_EN_ID, error: null };
    }
    const progress = Math.min(95, Math.round(((job.polls - 1) / (total - 1)) * 100));
    const stage = progress < 35 ? "extracting_text" : progress < 70 ? "finding_articles" : "mapping_syllabus";
    return { status: "processing", stage, progress, edition_id: null, error: null };
  }

  async listEditions(signal?: AbortSignal): Promise<{ items: Edition[] }> {
    await this.wait(signal);
    const items = EDITIONS.map((e) => ({ ...e, article_count: this.has("empty_edition") ? 0 : e.article_count }));
    return { items: clone(items) };
  }

  async getEdition(editionId: string, signal?: AbortSignal): Promise<EditionDetail> {
    await this.wait(signal);
    const edition = EDITIONS.find((e) => e.id === editionId);
    if (!edition) throw new ApiError({ code: "not_found", message: "Edition not found", retryable: false, status: 404 });
    const empty = this.has("empty_edition");
    const articles = empty ? [] : (ARTICLE_ORDER[editionId] ?? []).map((id) => summarize(ARTICLES[id]));
    return this.shape({ edition: { ...edition, article_count: articles.length }, articles });
  }

  async getArticle(articleId: string, signal?: AbortSignal): Promise<Article> {
    await this.wait(signal);
    const base = ARTICLES[articleId];
    if (!base) throw new ApiError({ code: "not_found", message: "Article not found", retryable: false, status: 404 });
    const article = clone(base);
    const state = this.load();
    article.cards = article.cards.map((c) => ({ ...c, due_at: this.dueAt(c, state) }));
    if (this.has("no_pyq")) {
      article.pyqs = [];
    } else if (this.has("pyq_preview") || this.has("missing_key")) {
      const preview = syntheticVerifiedPyqs(articleId).map((p) =>
        this.has("missing_key") ? { ...p, official_key: null, key_source: null } : p,
      );
      article.pyqs = [...article.pyqs, ...preview];
    }
    return this.shape(article);
  }

  async listPyqs(params: { year?: number; examType?: "prelims" | "mains"; limit: number; offset: number }, signal?: AbortSignal): Promise<PYQList> {
    await this.wait(signal);
    return { items: [], limit: params.limit, offset: params.offset };
  }

  async getPyq(_questionId: string, signal?: AbortSignal): Promise<PYQRecord> {
    await this.wait(signal);
    throw new ApiError({ code: "not_found", message: "PYQ not found", retryable: false, status: 404 });
  }

  async getPractice(articleId: string, signal?: AbortSignal): Promise<PracticeSet> {
    await this.wait(signal);
    const set = PRACTICE[articleId];
    if (!set) throw new ApiError({ code: "not_found", message: "Article not found", retryable: false, status: 404 });
    return this.shape(set);
  }

  async submitAttempt(req: AttemptRequest, signal?: AbortSignal): Promise<AttemptResult> {
    await this.wait(signal);
    const state = this.load();
    const existing = state.attempts[req.attempt_id];
    if (existing) return this.shape(existing.result); // retry with same attempt_id: never score twice
    if (this.has("attempt_failure") && !this.failedOnce.has(req.attempt_id)) {
      this.failedOnce.add(req.attempt_id);
      throw new ApiError({
        code: "service_unavailable",
        message: "Demo scenario: temporary failure while saving the attempt.",
        retryable: true,
        status: 503,
      });
    }
    const key = ANSWER_KEY[req.question_id];
    const options = Object.values(PRACTICE).flatMap((p) => p.mcqs).find((q) => q.id === req.question_id)?.options;
    if (!key || !options) {
      throw new ApiError({ code: "unknown_question", message: "Unknown question", retryable: false, status: 422 });
    }
    if (!Number.isInteger(req.selected_index) || req.selected_index < 0 || req.selected_index >= options.length) {
      throw new ApiError({ code: "invalid_choice", message: "Selected option is out of range", retryable: false, status: 422 });
    }
    const result: AttemptResult = {
      correct: req.selected_index === key.correct_index,
      correct_index: key.correct_index,
      explanation: key.explanation,
      sources: key.sources,
    };
    state.attempts[req.attempt_id] = { question_id: req.question_id, selected_index: req.selected_index, result };
    this.save(state);
    return this.shape(result);
  }

  async getProgress(signal?: AbortSignal): Promise<Progress> {
    await this.wait(signal);
    const state = this.load();
    const bySubject = new Map<string, { attempted: number; correct: number; articles: Set<string> }>();
    let attempted = 0;
    let correct = 0;
    for (const a of Object.values(state.attempts)) {
      const meta = QUESTION_META[a.question_id];
      if (!meta) continue;
      attempted += 1;
      if (a.result.correct) correct += 1;
      const row = bySubject.get(meta.subject) ?? { attempted: 0, correct: 0, articles: new Set<string>() };
      row.attempted += 1;
      if (a.result.correct) row.correct += 1;
      row.articles.add(meta.article_id);
      bySubject.set(meta.subject, row);
    }
    const subjects = [...bySubject.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([subject, r]) => ({ subject, attempted: r.attempted, correct: r.correct, article_ids: [...r.articles].sort() }));
    return { attempted, correct, subjects, due_count: this.dueCards(state).length };
  }

  async getDueReviews(signal?: AbortSignal): Promise<{ items: Card[] }> {
    await this.wait(signal);
    const state = this.load();
    const items = this.dueCards(state).map((c) => ({ ...c, due_at: this.dueAt(c, state) }));
    return this.shape({ items });
  }

  async submitReview(req: ReviewRequest, signal?: AbortSignal): Promise<ReviewResult> {
    await this.wait(signal);
    const state = this.load();
    const prior = state.reviews[req.review_id];
    if (prior) return { next_due_at: prior.next_due_at }; // idempotent retry
    if (!(req.rating in REVIEW_INTERVAL_DAYS)) {
      throw new ApiError({ code: "invalid_rating", message: "Unknown rating", retryable: false, status: 422 });
    }
    if (!this.allCards().some((c) => c.id === req.card_id)) {
      throw new ApiError({ code: "not_found", message: "Card not found", retryable: false, status: 404 });
    }
    const next = new Date(this.now().getTime() + REVIEW_INTERVAL_DAYS[req.rating] * 86_400_000).toISOString();
    state.reviews[req.review_id] = { card_id: req.card_id, rating: req.rating, next_due_at: next };
    state.cardDue[req.card_id] = next;
    this.save(state);
    return { next_due_at: next };
  }

  async getBookmarks(signal?: AbortSignal): Promise<{ article_ids: string[] }> {
    await this.wait(signal);
    return { article_ids: [...this.load().bookmarks] };
  }

  async saveBookmark(articleId: string, signal?: AbortSignal): Promise<void> {
    await this.wait(signal);
    if (!ARTICLES[articleId]) throw new ApiError({ code: "not_found", message: "Article not found", retryable: false, status: 404 });
    const state = this.load();
    if (!state.bookmarks.includes(articleId)) state.bookmarks.push(articleId);
    this.save(state);
  }

  async removeBookmark(articleId: string, signal?: AbortSignal): Promise<void> {
    await this.wait(signal);
    const state = this.load();
    state.bookmarks = state.bookmarks.filter((id) => id !== articleId);
    this.save(state);
  }
}

export function createMockClient(opts: MockOptions = {}): MockClient {
  return new MockClient(opts);
}
