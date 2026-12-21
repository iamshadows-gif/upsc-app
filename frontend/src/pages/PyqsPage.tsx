import { useState } from "react";
import { ArticlePractice } from "./RealPages";
import { Link, useParams } from "react-router-dom";
import { ErrorState, EmptyState, Loading } from "../components/StatusViews";
import { useI18n } from "../i18n/I18nProvider";
import { useStudy } from "../state/StudyProvider";
import { useAsync } from "../state/useAsync";
import type { PYQRecord } from "../types/api";

const PAGE_SIZE = 20;

function Source({ question }: { question: PYQRecord }) {
  const { t } = useI18n();
  let safeUrl: string | null = null;
  try {
    const url = new URL(question.source_url);
    if (url.protocol === "https:" || url.protocol === "http:") safeUrl = url.href;
  } catch {
    safeUrl = null;
  }
  return (
    <p className="small pyq-source">
      <strong>{t("pyq.source")}:</strong> {safeUrl
        ? <a href={safeUrl} target="_blank" rel="noreferrer">{question.source_title}</a>
        : question.source_title}
      <span className="muted"> · {t("pyq.sourcePage", { n: question.source_page })}</span>
    </p>
  );
}

function QuestionPreview({ question, link = true }: { question: PYQRecord; link?: boolean }) {
  const { t } = useI18n();
  const questionText = <p className="verbatim pyq-question-text">{question.question_text}</p>;
  return (
    <article className="card pyq-browser-card">
      <div className="row-between pyq-card-heading">
        <div className="meta-row">
          <span className="chip">{t("pyq.yearMeta", { n: question.year })}</span>
          <span className="chip">{question.exam_type === "prelims" ? t("pyq.prelims") : t("pyq.mains")}</span>
          <span className="chip">{t("pyq.paperMeta", { paper: question.paper })}</span>
          <span className="chip">{t("pyq.languageMeta", { language: question.language.toUpperCase() })}</span>
          <span className="chip">{t("pyq.questionNumberMeta", { n: question.question_number })}</span>
        </div>
        {link ? <Link className="btn btn-quiet" to={`/pyqs/${encodeURIComponent(question.id)}`}>{t("pyq.viewDetails")}</Link> : null}
      </div>
      {link ? <Link to={`/pyqs/${encodeURIComponent(question.id)}`} className="pyq-question-link" aria-label={t("pyq.openQuestion", { n: question.question_number })}>{questionText}</Link> : questionText}
      {question.options?.length ? (
        <ol className="options" type="A" aria-label={t("pyq.options")}>
          {question.options.map((option, index) => <li key={`${index}-${option}`}><span className="option-letter">{String.fromCharCode(65 + index)}.</span><span>{option}</span></li>)}
        </ol>
      ) : null}
      <Source question={question} />
    </article>
  );
}

export function PyqsPage() {
  const { t } = useI18n();
  const { client, epoch } = useStudy();
  const [yearInput, setYearInput] = useState("");
  const [examType, setExamType] = useState<"" | "prelims" | "mains">("");
  const [offset, setOffset] = useState(0);
  const year = /^\d{4}$/.test(yearInput) ? Number(yearInput) : undefined;
  const { state, reload } = useAsync(
    (signal) => client.listPyqs({ year, examType: examType || undefined, limit: PAGE_SIZE + 1, offset }, signal),
    [client, epoch, year, examType, offset],
  );
  const items = state.status === "ready" ? state.data.items.slice(0, PAGE_SIZE) : [];
  const hasNext = state.status === "ready" && state.data.items.length > PAGE_SIZE;

  function changeYear(value: string) { setYearInput(value); setOffset(0); }
  function changeExam(value: "" | "prelims" | "mains") { setExamType(value); setOffset(0); }

  return (
    <>
      <p className="eyebrow">{t("pyq.sectionLabel")}</p>
      <h1>{t("pyq.browserTitle")}</h1>
      <p className="lead">{t("pyq.browserIntro")}</p>
      <section className="card pyq-filters" aria-label={t("pyq.filters")}>
        <div className="filters">
          <label className="field">
            <span>{t("pyq.year")}</span>
            <input type="number" inputMode="numeric" min="1900" max="2100" step="1" value={yearInput} placeholder={t("pyq.yearAny")} onChange={(event) => changeYear(event.target.value)} />
          </label>
          <label className="field">
            <span>{t("pyq.examType")}</span>
            <select value={examType} onChange={(event) => changeExam(event.target.value as "" | "prelims" | "mains")}>
              <option value="">{t("pyq.allExamTypes")}</option>
              <option value="prelims">{t("pyq.prelims")}</option>
              <option value="mains">{t("pyq.mains")}</option>
            </select>
          </label>
          {yearInput || examType ? <button className="btn btn-quiet" type="button" onClick={() => { setYearInput(""); setExamType(""); setOffset(0); }}>{t("pyq.clearFilters")}</button> : null}
        </div>
      </section>
      {state.status === "loading" ? <Loading label={t("pyq.loading")} /> : null}
      {state.status === "error" ? <ErrorState error={state.error} onRetry={reload} /> : null}
      {state.status === "ready" && items.length === 0 ? (
        <EmptyState title={yearInput || examType ? t("pyq.noFilterResults") : t("pyq.emptyTitle")}>
          <p>{yearInput || examType ? t("pyq.noFilterHelp") : t("pyq.emptyHelp")}</p>
        </EmptyState>
      ) : null}
      {state.status === "ready" && items.length > 0 ? (
        <>
          <p className="muted small" aria-live="polite">{t("pyq.showing", { from: offset + 1, to: offset + items.length })}</p>
          <section aria-label={t("pyq.listLabel")}>
            {items.map((question) => <QuestionPreview key={question.id} question={question} />)}
          </section>
          <nav className="pagination" aria-label={t("pyq.pagination")}>
            <button type="button" className="btn" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>{t("pyq.previous")}</button>
            <span>{t("pyq.page", { n: Math.floor(offset / PAGE_SIZE) + 1 })}</span>
            <button type="button" className="btn" disabled={!hasNext} onClick={() => setOffset(offset + PAGE_SIZE)}>{t("pyq.next")}</button>
          </nav>
        </>
      ) : null}
    </>
  );
}

export function PyqDetailPage() {
  const { questionId = "" } = useParams();
  const { t, lang } = useI18n();
  const { client, epoch } = useStudy();
  const { state, reload } = useAsync((signal) => client.getPyq(questionId, signal), [client, questionId, epoch]);
  return (
    <>
      <p><Link to="/pyqs">← {t("pyq.backToList")}</Link></p>
      <h1>{t("pyq.detailTitle")}</h1>
      {state.status === "loading" ? <Loading label={t("pyq.loadingDetail")} /> : null}
      {state.status === "error" ? <ErrorState error={state.error} onRetry={reload} /> : null}
      {state.status === "ready" ? <><QuestionPreview question={state.data} link={false} /><ArticlePractice key={questionId} articleId={questionId} hi={lang === "hi"} source="pyq" /></> : null}
    </>
  );
}
