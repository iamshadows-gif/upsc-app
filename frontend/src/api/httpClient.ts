import type {
  Article,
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
  ReviewRequest,
  ReviewResult,
} from "../types/api";
import { ApiError, isAbortError } from "./errors";
import type { StudyClient } from "./studyClient";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

interface RequestOptions {
  body?: BodyInit;
  json?: unknown;
  signal?: AbortSignal;
}

function defaultRetryable(status: number): boolean {
  return status >= 500 || status === 429 || status === 408;
}

function codeForStatus(status: number): string {
  if (status === 413) return "payload_too_large";
  if (status === 422) return "validation_error";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "server_error";
  return "http_error";
}

async function errorFromResponse(res: Response): Promise<ApiError> {
  let code = codeForStatus(res.status);
  let message = `Request failed with status ${res.status}`;
  let retryable = defaultRetryable(res.status);
  try {
    const text = await res.text();
    if (text.trim()) {
      const parsed: unknown = JSON.parse(text);
      const err = (parsed as { error?: Record<string, unknown> } | null)?.error;
      if (err && typeof err === "object") {
        if (typeof err.code === "string") code = err.code;
        if (typeof err.message === "string") message = err.message;
        if (typeof err.retryable === "boolean") retryable = err.retryable;
      }
    }
  } catch {
    // Non-JSON error body (e.g. HTML from a proxy): keep the status-derived defaults.
  }
  // 413 and 422 are always keyed by status so the UI can show specific guidance.
  if (res.status === 413) code = "payload_too_large";
  if (res.status === 422 && code === "http_error") code = "validation_error";
  return new ApiError({ code, message, retryable, status: res.status });
}

const arr = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : []);

export class HttpClient implements StudyClient {
  readonly mode = "http" as const;
  private readonly base: string;
  private readonly fetchImpl: FetchLike;

  constructor(baseUrl: string, fetchImpl?: FetchLike) {
    this.base = baseUrl.replace(/\/+$/, "");
    this.fetchImpl = fetchImpl ?? ((input, init) => fetch(input, init));
  }

  private async request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
    const headers: Record<string, string> = { Accept: "application/json" };
    let body: BodyInit | undefined = opts.body;
    if (opts.json !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(opts.json);
    }
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.base}${path}`, { method, headers, body, signal: opts.signal });
    } catch (e) {
      if (isAbortError(e)) throw e;
      throw new ApiError({
        code: "network_error",
        message: "Could not reach the server",
        retryable: true,
        status: 0,
      });
    }
    if (!res.ok) throw await errorFromResponse(res);
    if (res.status === 204) return undefined as T;
    let text: string;
    try {
      text = await res.text();
    } catch (e) {
      if (isAbortError(e)) throw e;
      throw new ApiError({ code: "network_error", message: "Connection lost", retryable: true });
    }
    if (!text.trim()) return undefined as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError({
        code: "invalid_response",
        message: "The server returned a response that is not valid JSON",
        retryable: false,
        status: res.status,
      });
    }
  }

  async createEdition(file: File, studyLanguage: Lang, signal?: AbortSignal, englishPdf = false): Promise<{ job_id: string }> {
    const form = new FormData();
    form.append("file", file, file.name);
    form.append("study_language", studyLanguage);
    form.append("english_pdf", String(englishPdf));
    // No Content-Type header: the browser adds the multipart boundary.
    const out = await this.request<{ job_id?: string }>("POST", "/editions", { body: form, signal });
    if (!out || typeof out.job_id !== "string" || !out.job_id) {
      throw new ApiError({ code: "invalid_response", message: "Missing job_id in response", retryable: false });
    }
    return { job_id: out.job_id };
  }

  getJob(jobId: string, signal?: AbortSignal): Promise<Job> {
    return this.request<Job>("GET", `/jobs/${encodeURIComponent(jobId)}`, { signal });
  }

  async listEditions(signal?: AbortSignal): Promise<{ items: Edition[] }> {
    const out = await this.request<{ items?: Edition[] }>("GET", "/editions", { signal });
    return { items: arr(out?.items) };
  }

  async getEdition(editionId: string, signal?: AbortSignal): Promise<EditionDetail> {
    const out = await this.request<EditionDetail>("GET", `/editions/${encodeURIComponent(editionId)}`, { signal });
    return { edition: out.edition, articles: arr(out.articles) };
  }

  async getArticle(articleId: string, signal?: AbortSignal): Promise<Article> {
    const a = await this.request<Article>("GET", `/articles/${encodeURIComponent(articleId)}`, { signal });
    return {
      ...a,
      gs_papers: arr(a.gs_papers),
      facts: arr(a.facts),
      static_concepts: arr(a.static_concepts),
      syllabus: arr(a.syllabus),
      prelims: arr(a.prelims),
      mains: arr(a.mains),
      ncert: arr(a.ncert),
      sources: arr(a.sources),
      pyqs: arr(a.pyqs),
      cards: arr(a.cards),
    };
  }

  async listPyqs(params: { year?: number; examType?: "prelims" | "mains"; limit: number; offset: number }, signal?: AbortSignal): Promise<PYQList> {
    const query = new URLSearchParams({ limit: String(params.limit), offset: String(params.offset) });
    if (params.year !== undefined) query.set("year", String(params.year));
    if (params.examType) query.set("exam_type", params.examType);
    const out = await this.request<PYQList>("GET", `/pyqs?${query.toString()}`, { signal });
    return { items: arr(out?.items), limit: out?.limit ?? params.limit, offset: out?.offset ?? params.offset };
  }

  getPyq(questionId: string, signal?: AbortSignal): Promise<PYQRecord> {
    return this.request<PYQRecord>("GET", `/pyqs/${encodeURIComponent(questionId)}`, { signal });
  }

  async getPractice(articleId: string, signal?: AbortSignal): Promise<PracticeSet> {
    const out = await this.request<PracticeSet>("GET", `/articles/${encodeURIComponent(articleId)}/practice`, { signal });
    return { mcqs: arr(out?.mcqs), mains: arr(out?.mains) };
  }

  submitAttempt(req: AttemptRequest, signal?: AbortSignal): Promise<AttemptResult> {
    return this.request<AttemptResult>("POST", "/attempts", { json: req, signal });
  }

  async getProgress(signal?: AbortSignal): Promise<Progress> {
    const p = await this.request<Progress>("GET", "/progress", { signal });
    return { ...p, subjects: arr(p.subjects).map((s) => ({ ...s, article_ids: arr(s.article_ids) })) };
  }

  async getDueReviews(signal?: AbortSignal): Promise<{ items: Card[] }> {
    const out = await this.request<{ items?: Card[] }>("GET", "/reviews/due", { signal });
    return { items: arr(out?.items) };
  }

  submitReview(req: ReviewRequest, signal?: AbortSignal): Promise<ReviewResult> {
    return this.request<ReviewResult>("POST", "/reviews", { json: req, signal });
  }

  async getBookmarks(signal?: AbortSignal): Promise<{ article_ids: string[] }> {
    const out = await this.request<{ article_ids?: string[] }>("GET", "/bookmarks", { signal });
    return { article_ids: arr(out?.article_ids) };
  }

  async saveBookmark(articleId: string, signal?: AbortSignal): Promise<void> {
    await this.request<void>("PUT", `/bookmarks/${encodeURIComponent(articleId)}`, { signal });
  }

  async removeBookmark(articleId: string, signal?: AbortSignal): Promise<void> {
    await this.request<void>("DELETE", `/bookmarks/${encodeURIComponent(articleId)}`, { signal });
  }
}
