/**
 * Integration contract v1 types. JSON keys are snake_case, exactly as on the wire.
 * Anything marked "extension" is NOT part of v1 and is optional (see HANDOFF.md).
 */

export type Lang = "en" | "hi";

/** Localized text "T": en and/or hi. */
export interface LocalizedText {
  en?: string;
  hi?: string;
}

export interface Source {
  id: string;
  kind: string;
  title: string;
  /** 1-based page */
  page: number;
  url: string | null;
}

export interface Edition {
  id: string;
  publication: string;
  /** YYYY-MM-DD */
  date: string;
  language: string;
  article_count: number;
}

export type Relevance = "high" | "medium" | "low";

export interface ArticleSummary {
  id: string;
  edition_id: string;
  title: LocalizedText;
  subject: string;
  gs_papers: string[];
  topic: LocalizedText;
  relevance: Relevance;
  reason: LocalizedText;
  source: Source;
}

export interface Passage {
  book: string;
  class_no: number;
  edition: string;
  chapter: string;
  excerpt: LocalizedText;
  source: Source;
}

/** A verified past-paper question returned by GET /pyqs. */
export interface PYQRecord {
  id: string;
  year: number;
  exam_type: "prelims" | "mains";
  paper: string;
  question_number: string;
  language: string;
  question_text: string;
  options: string[] | null;
  source_title: string;
  source_url: string;
  source_page: number;
}

export interface PYQList {
  items: PYQRecord[];
  limit: number;
  offset: number;
}

export interface PYQTranslation {
  language: string;
  text: string;
  options: string[];
}

export interface PYQ {
  id: string;
  verified: boolean;
  year: number;
  exam: string;
  paper: string;
  question_no: number | string;
  original_language: string;
  original_text: string;
  options: string[];
  official_key: string | null;
  key_source: Source | null;
  match_reason: LocalizedText;
  source: Source;
  /** extension (optional, not in v1): a clearly separate translation of the original */
  translation?: PYQTranslation | null;
}

export interface Card {
  id: string;
  article_id: string;
  front: LocalizedText;
  back: LocalizedText;
  /** ISO UTC timestamp */
  due_at: string;
}

export interface Article extends ArticleSummary {
  why_in_news: LocalizedText;
  facts: LocalizedText[];
  static_concepts: LocalizedText[];
  syllabus: LocalizedText[];
  prelims: LocalizedText[];
  mains: LocalizedText[];
  ncert: Passage[];
  sources: Source[];
  pyqs: PYQ[];
  cards: Card[];
}

export interface EditionDetail {
  edition: Edition;
  articles: ArticleSummary[];
}

export type JobStatus = "queued" | "processing" | "ready" | "failed";

export interface ApiErrorBody {
  code: string;
  message: string;
  retryable: boolean;
}

export interface Job {
  status: JobStatus;
  stage: string | null;
  /** 0-100 or null */
  progress: number | null;
  edition_id: string | null;
  ocr?: { completed: number; total: number; failed_pages: number[] };
  error: ApiErrorBody | null;
}

export interface McqQuestion {
  id: string;
  subject: string;
  stem: LocalizedText;
  options: LocalizedText[];
}

export interface MainsPrompt {
  id: string;
  prompt: LocalizedText;
  word_limit: number;
  discussion_points: LocalizedText[];
}

export interface PracticeSet {
  mcqs: McqQuestion[];
  mains: MainsPrompt[];
}

export interface AttemptRequest {
  attempt_id: string;
  question_id: string;
  selected_index: number;
}

export interface AttemptResult {
  correct: boolean;
  correct_index: number;
  explanation: LocalizedText;
  sources: Source[];
}

export interface SubjectProgress {
  subject: string;
  attempted: number;
  correct: number;
  article_ids: string[];
}

export interface Progress {
  attempted: number;
  correct: number;
  subjects: SubjectProgress[];
  due_count: number;
}

export type Rating = "again" | "hard" | "good" | "easy";

export interface ReviewRequest {
  review_id: string;
  card_id: string;
  rating: Rating;
}

export interface ReviewResult {
  next_due_at: string;
}
