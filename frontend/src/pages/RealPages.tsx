import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/errors";
import { DEFAULT_API_BASE_URL } from "../api/createClient";
import { AiBadge } from "../components/Provenance";
import { EmptyState, ErrorState, Loading } from "../components/StatusViews";
import { UploadPanel } from "../components/UploadPanel";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  FileIcon,
  InfoIcon,
  LayersIcon,
  NewspaperIcon,
  SparkleIcon,
} from "../components/icons";
import { useI18n } from "../i18n/I18nProvider";
import { useAsync } from "../state/useAsync";

type Edition = { id: string; filename: string; candidate_count: number };
type Candidate = { id: string; page: number; source_pages?: number[]; continued_on?: number | null; headline: string };

type EditionDetail = { ocr?: { completed: number; total: number; failed_pages: number[] }; id: string; filename: string; candidates: Candidate[]; excluded_advertisements: number };
type Article = Candidate & { edition_id: string; filename: string; text: string; review_required: boolean };

function useSourcePages() {
  const { t } = useI18n();
  return (a: Candidate) => {
    const pages = a.source_pages ?? [a.page];
    const label = pages.length > 1 ? t("real.pdfPages") : t("real.pdfPage");
    const next = a.continued_on ? ` · ${t("real.continuedOn")} ${a.continued_on}` : "";
    return `${label} ${pages.join(", ")}${next}`;
  };
}

async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  const base = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, "");
  let response: Response;
  try {
    response = await fetch(`${base}/real${path}`, { signal });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new ApiError({ code: "network_error", message: "Could not reach the server", retryable: true });
  }
  if (!response.ok)
    throw new ApiError({
      code: response.status === 404 ? "not_found" : "http_error",
      message: `Request failed (${response.status})`,
      retryable: response.status >= 500,
    });
  return response.json() as Promise<T>;
}

export function RealHome() {
  const { t } = useI18n();
  const { state, reload } = useAsync((signal) => get<{ items: Edition[] }>("/editions", signal), []);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  async function deleteUploads(id?: string, filename?: string) {
    if (!window.confirm(id ? `Delete "${filename}" and its extracted articles?` : "Delete all uploaded newspapers and their extracted articles?")) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const base = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, "");
      const response = await fetch(`${base}/real/editions${id ? "/" + encodeURIComponent(id) : ""}`, { method: "DELETE" });
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      reload();
    } catch {
      setDeleteError("Could not delete the newspaper. Please try again.");
    } finally {
      setDeleting(false);
    }
  }


  return (
    <div className="page">
      <header className="page-hero">
        <p className="eyebrow">{t("app.name")}</p>
        <h1>{t("real.title")}</h1>
        <p className="lead">{t("real.intro")}</p>
      </header>

      <div className="today-grid">
        <div className="stack">
          <section className="card" aria-labelledby="prev-h">
            <div className="card-head">
              <div className="card-head__text">
                <h2 id="prev-h">
                  <LayersIcon className="icon-sm" aria-hidden="true" /> {t("real.uploads")}
                </h2>
                <p>{t("real.uploadsHelp")}</p>
              </div>
            </div>

            {deleteError && <p role="alert">{deleteError}</p>}
            {state.status === "ready" && state.data.items.length > 0 && (
              <button type="button" className="btn btn-sm" disabled={deleting} onClick={() => void deleteUploads()}>Delete all uploads</button>
            )}
            {state.status === "loading" && <Loading />}
            {state.status === "error" && <ErrorState error={state.error} onRetry={reload} />}
            {state.status === "ready" &&
              (state.data.items.length === 0 ? (
                <EmptyState title={t("real.noUploads")} />
              ) : (
                <div className="edition-list">
                  {state.data.items.map((e) => (
                    <div key={e.id} className="edition-row">
                      <span className="edition-row__body">
                        <span className="edition-row__title" lang="en">
                          <FileIcon className="icon-sm" aria-hidden="true" /> {e.filename}
                        </span>
                        <span className="muted small">
                          {t("real.candidateCount", { n: e.candidate_count })}
                        </span>
                      </span>
                      <button type="button" className="btn btn-sm" disabled={deleting} onClick={() => void deleteUploads(e.id, e.filename)}>Delete</button>
                      <Link className="btn btn-primary btn-sm" to={`/edition/${encodeURIComponent(e.id)}`}>
                        {t("real.open")}
                        <ArrowRightIcon />
                      </Link>
                    </div>
                  ))}
                </div>
              ))}
          </section>
        </div>

        <aside className="split__aside">
          <UploadPanel />
        </aside>
      </div>
    </div>
  );
}

export function RealEdition() {
  const { editionId = "" } = useParams();
  const { t, lang } = useI18n();
  const sourcePages = useSourcePages();
  const { state, reload } = useAsync(
    (signal) => get<EditionDetail>(`/editions/${encodeURIComponent(editionId)}`, signal),
    [editionId],
  );

  return (
    <div className="page">
      <p className="breadcrumb">
        <Link to="/">
          <ArrowLeftIcon />
          {t("real.backHome")}
        </Link>
      </p>

      {state.status === "loading" && <Loading />}
      {state.status === "error" && <ErrorState error={state.error} onRetry={reload} />}

      {state.status === "ready" && (
        <>
          <header className="page-hero">
            <p className="eyebrow">{t("real.editionLabel")}</p>
            <h1 lang="en">{state.data.filename}</h1>
            <p className="notice notice--warn">{t("real.candidateNotice")}</p>
            {state.data.ocr && state.data.ocr.failed_pages.length > 0 ? <p className="notice notice--warn" role="alert">{lang === "hi" ? "इन पृष्ठों पर OCR विफल रहा या कोई लेख नहीं मिला" : "OCR failed or found no article text on pages"}: {state.data.ocr.failed_pages.join(", ")}. {lang === "hi" ? "मूल PDF जाँचें।" : "Check the original PDF."}</p> : null}
            <div className="page-hero__meta">
              <span className="badge badge--accent">
                <NewspaperIcon />
                {t("real.candidateCount", { n: state.data.candidates.length })}
              </span>
              <span className="badge badge--neutral">
                <InfoIcon />
                {t("real.excludedAds", { n: state.data.excluded_advertisements })}
              </span>
            </div>
          </header>

          <section className="card" aria-labelledby="candidates-h">
            <div className="card-head">
              <div className="card-head__text">
                <h2 id="candidates-h">{t("real.candidates")}</h2>
                <p>{t("real.candidatesHelp")}</p>
              </div>
            </div>

            {state.data.candidates.length === 0 ? (
              <EmptyState title={t("real.noCandidates")} />
            ) : (
              <ol className="headline-list">
                {state.data.candidates.map((a, index) => (
                  <li className="headline card card--hover" key={a.id}>
                    <div className="rank" aria-hidden="true">
                      {index + 1}
                    </div>
                    <div className="headline-body">
                      <h3 className="headline-title">
                        <Link to={`/article/${encodeURIComponent(a.id)}`} lang="en">
                          {a.headline}
                        </Link>
                      </h3>
                      <p className="muted small" style={{ margin: 0 }}>
                        {sourcePages(a)}
                      </p>
                    </div>
                    <Link className="btn btn-quiet btn-sm" to={`/article/${encodeURIComponent(a.id)}`} aria-label={`${t("real.open")}: ${a.headline}`}>
                      {t("real.open")}
                      <ArrowRightIcon />
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}
    </div>
  );
}

type Practice = { mcqs: { question: string; options: string[]; answer: number; explanation: string }[]; mains: string[]; model: string };

/** AI practice for one extracted article or one verified PYQ. Always visibly marked as generated. */
export function ArticlePractice({ articleId, source = "article" }: { articleId: string; source?: "article" | "pyq" }) {
  const { t, lang } = useI18n();
  const [data, setData] = useState<Practice | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [shown, setShown] = useState<number[]>([]);

  async function generate() {
    setLoading(true);
    setMessage("");
    setData(null);
    setShown([]);
    const base = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, "");
    try {
      const res = await fetch(
        `${base}${source === "pyq" ? "/pyqs/" : "/real/articles/"}${encodeURIComponent(articleId)}/practice?language=${lang}`,
        { method: "POST" },
      );
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error?.message || t("real.practice.error"));
      setData(body as Practice);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : t("real.practice.offline"));
    } finally {
      setLoading(false);
    }
  }

  const toggleAnswer = (index: number) =>
    setShown((old) => (old.includes(index) ? old.filter((x) => x !== index) : [...old, index]));

  return (
    <section className="card card--ai practice-panel" aria-labelledby="ai-practice-h" aria-busy={loading}>
      <div className="practice-panel__head">
        <div className="cluster">
          <AiBadge />
          <h2 id="ai-practice-h">{t("real.practice.title")}</h2>
        </div>
        <p>{t("real.practice.intro")}</p>
      </div>

      {!data && !loading ? (
        <div className="practice-panel__empty">
          <span className="dropzone__icon" aria-hidden="true">
            <SparkleIcon />
          </span>
          <p>{t("real.practice.empty")}</p>
          <button type="button" className="btn btn-ai" onClick={generate}>
            <SparkleIcon />
            {t("real.practice.generate")}
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="practice-panel__empty" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <p>{t("real.practice.generating")}</p>
        </div>
      ) : null}

      {message ? (
        <p role="alert" className="error-text" style={{ margin: 0 }}>
          {message}
        </p>
      ) : null}

      {data ? (
        <div className="stack">
          <div className="spread">
            <h3 style={{ margin: 0 }}>{t("real.practice.mcqs")}</h3>
            <button type="button" className="btn btn-sm btn-quiet" onClick={generate}>
              <SparkleIcon />
              {t("real.practice.regenerate")}
            </button>
          </div>

          {data.mcqs.length === 0 ? <p className="muted">{t("real.practice.noMcqs")}</p> : null}
          {data.mcqs.map((q, i) => {
            const open = shown.includes(i);
            const letter = String.fromCharCode(65 + q.answer);
            return (
              <div className="mcq-item" key={i}>
                <div className="mcq-item__head">
                  <span className="mcq-item__num" aria-hidden="true">
                    {i + 1}
                  </span>
                  <h4 className="mcq-item__stem">{q.question}</h4>
                </div>
                <ol className="options" type="a" aria-label={t("pyq.options")}>
                  {q.options.map((o, j) => (
                    <li key={j}>
                      <span className="option-letter" aria-hidden="true">
                        {String.fromCharCode(65 + j)}
                      </span>
                      <span>{o}</span>
                    </li>
                  ))}
                </ol>
                <div>
                  <button
                    type="button"
                    className="btn btn-sm btn-quiet"
                    aria-expanded={open}
                    onClick={() => toggleAnswer(i)}
                  >
                    {open ? t("real.practice.hideAnswer") : t("real.practice.showAnswer")}
                  </button>
                </div>
                {open ? (
                  <div className="answer-box" role="status">
                    <strong>
                      {letter}. {q.options[q.answer]}
                    </strong>{" "}
                    — {q.explanation}
                  </div>
                ) : null}
              </div>
            );
          })}

          <div>
            <h3>{t("real.practice.mains")}</h3>
            {data.mains.length === 0 ? (
              <p className="muted">{t("real.practice.noMains")}</p>
            ) : (
              <ol className="mains-list">
                {data.mains.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ol>
            )}
          </div>

          <p className="muted tiny" style={{ margin: 0 }}>
            {t("real.practice.model", { model: data.model })}
          </p>
        </div>
      ) : null}
    </section>
  );
}

function ArticleSummary({ articleId }: { articleId: string }) {
  const { lang } = useI18n();
  const [summary, setSummary] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setSummary("");
    setError("");
    const base = (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, "");
    fetch(`${base}/real/articles/${encodeURIComponent(articleId)}/summary?language=${lang}`, {
      method: "POST",
      signal: controller.signal,
    }).then(async (response) => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message || "Unable to generate summary.");
      setSummary(body.summary);
    }).catch((err: unknown) => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Unable to generate summary.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [articleId, lang, attempt]);

  return <section className="card" aria-labelledby="summary-heading">
    <h2 id="summary-heading">{lang === "hi" ? "AI सारांश" : "AI-generated summary"}</h2>
    <p className="muted small">{lang === "hi" ? "तथ्यों को मूल लेख से जाँचें।" : "Check facts against the original article. AI can make mistakes."}</p>
    {loading && <p role="status">{lang === "hi" ? "सारांश बन रहा है…" : "Generating summary…"}</p>}
    {error && <div role="alert"><p>{error}</p><button type="button" className="btn btn-sm" onClick={() => setAttempt((n) => n + 1)}>Retry</button></div>}
    {summary && <div className="prose"><p>{summary}</p></div>}
  </section>;
}

export function RealArticle() {
  const { articleId = "" } = useParams();
  const { t } = useI18n();
  const sourcePages = useSourcePages();
  const { state, reload } = useAsync(
    (signal) => get<Article>(`/articles/${encodeURIComponent(articleId)}`, signal),
    [articleId],
  );

  return (
    <div className="page">
      {state.status === "loading" && <Loading />}
      {state.status === "error" && <ErrorState error={state.error} onRetry={reload} />}

      {state.status === "ready" && (
        <>
          <p className="breadcrumb">
            <Link to={`/edition/${encodeURIComponent(state.data.edition_id)}`}>
              <ArrowLeftIcon />
              {t("real.backEdition")}
            </Link>
          </p>

          <header className="article-head">
            <ul className="meta-row">
              <li>
                <span className="badge badge--accent">
                  <NewspaperIcon />
                  {t("real.articleLabel")}
                </span>
              </li>
              <li>
                <span className="badge badge--warn">
                  <InfoIcon />
                  {t("real.reviewRequired")}
                </span>
              </li>
            </ul>
            <h1 lang="en">{state.data.headline}</h1>
            <p className="reader-meta">
              <span>
                <FileIcon className="icon-sm" aria-hidden="true" /> {state.data.filename}
              </span>
              <span>·</span>
              <span>{sourcePages(state.data)}</span>
            </p>
          </header>

          <p className="notice notice--warn">{t("real.articleNotice")}</p>

          <div className="split split--reader">
            <div className="split__main stack">
              <ArticleSummary key={articleId} articleId={articleId} />
              <section className="card" aria-labelledby="extracted-h">
                <div className="card-head">
                  <div className="card-head__text">
                    <h2 id="extracted-h">{t("real.extractedText")}</h2>
                    <p>{t("real.extractedHelp")}</p>
                  </div>
                </div>
                <div className="prose">
                  <p>{state.data.text}</p>
                </div>
              </section>

              <ArticlePractice key={articleId} articleId={articleId} />
            </div>

            <aside className="split__aside">
              <div className="card study-card">
                <h2>{t("real.sourceCard")}</h2>
                <dl className="stats" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
                  <div>
                    <dt>{t("real.sourceFile")}</dt>
                    <dd lang="en" style={{ fontSize: "var(--text-base)" }}>
                      {state.data.filename}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("real.sourcePages")}</dt>
                    <dd style={{ fontSize: "var(--text-base)" }}>
                      {(state.data.source_pages ?? [state.data.page]).join(", ")}
                    </dd>
                  </div>
                </dl>
                <p className="muted tiny" style={{ marginTop: "0.75rem" }}>
                  {t("real.asideHelp")}
                </p>
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
