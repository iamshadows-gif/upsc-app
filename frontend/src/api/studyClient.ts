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

/**
 * The only way components reach data. Implemented by MockClient (fixtures, browser-only)
 * and HttpClient (contract v1). Every method accepts an AbortSignal.
 */
export interface StudyClient {
  readonly mode: "mock" | "http";
  createEdition(file: File, studyLanguage: Lang, signal?: AbortSignal, englishPdf?: boolean): Promise<{ job_id: string }>;
  getJob(jobId: string, signal?: AbortSignal): Promise<Job>;
  listEditions(signal?: AbortSignal): Promise<{ items: Edition[] }>;
  getEdition(editionId: string, signal?: AbortSignal): Promise<EditionDetail>;
  getArticle(articleId: string, signal?: AbortSignal): Promise<Article>;
  listPyqs(params: { year?: number; examType?: "prelims" | "mains"; limit: number; offset: number }, signal?: AbortSignal): Promise<PYQList>;
  getPyq(questionId: string, signal?: AbortSignal): Promise<PYQRecord>;
  getPractice(articleId: string, signal?: AbortSignal): Promise<PracticeSet>;
  submitAttempt(req: AttemptRequest, signal?: AbortSignal): Promise<AttemptResult>;
  getProgress(signal?: AbortSignal): Promise<Progress>;
  getDueReviews(signal?: AbortSignal): Promise<{ items: Card[] }>;
  submitReview(req: ReviewRequest, signal?: AbortSignal): Promise<ReviewResult>;
  getBookmarks(signal?: AbortSignal): Promise<{ article_ids: string[] }>;
  saveBookmark(articleId: string, signal?: AbortSignal): Promise<void>;
  removeBookmark(articleId: string, signal?: AbortSignal): Promise<void>;
}
