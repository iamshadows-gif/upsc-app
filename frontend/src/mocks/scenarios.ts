export const SCENARIO_IDS = [
  "upload_failure",
  "slow_job",
  "stuck_job",
  "empty_edition",
  "missing_translation",
  "no_pyq",
  "pyq_preview",
  "missing_key",
  "unavailable_citation",
  "attempt_failure",
  "empty_review_queue",
] as const;

export type ScenarioId = (typeof SCENARIO_IDS)[number];

export const SCENARIO_STORAGE_KEY = "upsc.v1.mock.scenarios";

export function isScenarioId(v: unknown): v is ScenarioId {
  return typeof v === "string" && (SCENARIO_IDS as readonly string[]).includes(v);
}

/** English-only descriptions: this page is a developer/demo control, not student UI copy. */
export const SCENARIO_DESCRIPTIONS: Record<ScenarioId, string> = {
  upload_failure: "Uploads fail at the extraction stage with a retryable error (until you switch this off).",
  slow_job: "The processing job takes about 20 polls (~40 s) instead of ~4.",
  stuck_job: "The job never finishes, so the five-minute polling timeout and Resume are shown.",
  empty_edition: "Editions report zero articles (empty-state check).",
  missing_translation: "Hindi text is removed from every localized field; Hindi mode falls back to English with a label.",
  no_pyq: "Articles return no PYQ records at all.",
  pyq_preview: "Adds clearly marked synthetic VERIFIED PYQ records (with official key) to preview the verified layout. Not real exam questions.",
  missing_key: "Same synthetic verified PYQs, but with the official key and key source removed.",
  unavailable_citation: "All source URLs become null: citations render as plain metadata.",
  attempt_failure: "The first POST /attempts for each attempt_id fails with a retryable 503; retrying the same attempt_id succeeds and is scored once.",
  empty_review_queue: "No cards are due; progress reports due_count 0.",
};
