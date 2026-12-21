import { useEffect, useId, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ProvenanceLegend, VerifiedBadge } from "../components/Provenance";
import { EmptyState, ErrorState, Loading } from "../components/StatusViews";
import { ArrowLeftIcon, ArrowRightIcon, ChevronDownIcon, FilterIcon, SearchIcon } from "../components/icons";
import { useI18n } from "../i18n/I18nProvider";
import { useIsNarrow } from "../lib/media";
import { useStudy } from "../state/StudyProvider";
import { useAsync } from "../state/useAsync";
import type { PYQRecord } from "../types/api";
import { ArticlePractice } from "./RealPages";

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
    <p className="pyq-source">
      <strong>{t("pyq.source")}:</strong>{" "}
      {safeUrl ? (
        <a href={safeUrl} target="_blank" rel="noreferrer">
          {question.source_title}
        </a>
      ) : (
        question.source_title
      )}
      <span className="muted"> · {t("pyq.sourcePage", { n: question.source_page })}</span>
    </p>
  );
}

function QuestionPreview({ question, link = true }: { question: PYQRecord; link?: boolean }) {
  const { t } = useI18n();
  const questionText = <p className="verbatim pyq-question-text">{question.question_text}</p>;
  return (
    <article className="card pyq-browser-card">
      <div className="pyq-browser-card__head">
        <div className="meta-row">
          <VerifiedBadge />
          <span className="badge badge--neutral">{t("pyq.yearMeta", { n: question.year })}</span>
          <span className="badge badge--neutral">
            {question.exam_type === "prelims" ? t("pyq.prelims") : t("pyq.mains")}
          </span>
          <span className="badge badge--neutral">{t("pyq.paperMeta", { paper: question.paper })}</span>
          <span className="badge badge--neutral">
            {t("pyq.languageMeta", { language: question.language.toUpperCase() })}
          </span>
          <span className="badge badge--neutral">
            {t("pyq.questionNumberMeta", { n: question.question_number })}
          </span>
        </div>
        {link ? (
          <Link className="btn btn-quiet btn-sm" to={`/pyqs/${encodeURIComponent(question.id)}`}>
            {t("pyq.viewDetails")}
            <ArrowRightIcon />
          </Link>
        ) : null}
      </div>

      {link ? (
        <Link
          to={`/pyqs/${encodeURIComponent(question.id)}`}
          className="pyq-question-link"
          aria-label={t("pyq.openQuestion", { n: question.question_number })}
        >
          {questionText}
        </Link>
      ) : (
        questionText
      )}

      {question.options?.length ? (
        <ol className="options" type="A" aria-label={t("pyq.options")}>
          {question.options.map((option, index) => (
            <li key={`${index}-${option}`}>
              <span className="option-letter">{String.fromCharCode(65 + index)}</span>
              <span>{option}</span>
            </li>
          ))}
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
  const narrow = useIsNarrow();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    setFiltersOpen(!narrow);
  }, [narrow]);

  const { state, reload } = useAsync(
    (signal) => client.listPyqs({ year, examType: examType || undefined, limit: PAGE_SIZE + 1, offset }, signal),
    [client, epoch, year, examType, offset],
  );
  const items = state.status === "ready" ? state.data.items.slice(0, PAGE_SIZE) : [];
  const hasNext = state.status === "ready" && state.data.items.length > PAGE_SIZE;
  const hasFilters = !!yearInput || !!examType;
  const showFilters = !narrow || filtersOpen;

  function changeYear(value: string) {
    setYearInput(value);
    setOffset(0);
  }
  function changeExam(value: "" | "prelims" | "mains") {
    setExamType(value);
    setOffset(0);
  }
  function clearFilters() {
    setYearInput("");
    setExamType("");
    setOffset(0);
  }

  return (
    <div className="page">
      <header className="page-hero">
        <p className="eyebrow">{t("pyq.sectionLabel")}</p>
        <h1>{t("pyq.browserTitle")}</h1>
        <p className="lead">{t("pyq.browserIntro")}</p>
      </header>

      <ProvenanceLegend />

      <section className="filters" aria-label={t("pyq.filters")}>
        {narrow ? (
          <button
            type="button"
            className="filters__toggle"
            aria-expanded={showFilters}
            aria-controls={panelId}
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <FilterIcon className="icon-sm" aria-hidden="true" />
            {t("pyq.filters")}
            {hasFilters ? (
              <span className="filters__count" aria-hidden="true">
                {[yearInput, examType].filter(Boolean).length}
              </span>
            ) : null}
            <ChevronDownIcon className="icon-sm filters__toggle-icon" aria-hidden="true" />
          </button>
        ) : (
          <p className="filters__label" style={{ alignSelf: "center", margin: 0 }}>
            <FilterIcon className="icon-sm" aria-hidden="true" /> {t("pyq.filters")}
          </p>
        )}

        <div id={panelId} hidden={!showFilters} className="filters__panel">
          <div className="filters__field">
            <label className="filters__label" htmlFor="pyq-year">
              {t("pyq.year")}
            </label>
            <input
              id="pyq-year"
              className="filters__select filters__input"
              style={{ minWidth: "6.5rem" }}
              type="number"
              inputMode="numeric"
              min="1900"
              max="2100"
              step="1"
              value={yearInput}
              placeholder={t("pyq.yearAny")}
              onChange={(event) => changeYear(event.target.value)}
            />
          </div>
          <div className="filters__field">
            <label className="filters__label" htmlFor="pyq-exam">
              {t("pyq.examType")}
            </label>
            <select
              id="pyq-exam"
              className="filters__select"
              value={examType}
              onChange={(event) => changeExam(event.target.value as "" | "prelims" | "mains")}
            >
              <option value="">{t("pyq.allExamTypes")}</option>
              <option value="prelims">{t("pyq.prelims")}</option>
              <option value="mains">{t("pyq.mains")}</option>
            </select>
          </div>
          {hasFilters ? (
            <button className="btn btn-quiet btn-sm filters__clear" type="button" onClick={clearFilters}>
              {t("pyq.clearFilters")}
            </button>
          ) : null}
        </div>
      </section>

      {state.status === "loading" ? <Loading label={t("pyq.loading")} /> : null}
      {state.status === "error" ? <ErrorState error={state.error} onRetry={reload} /> : null}

      {state.status === "ready" && items.length === 0 ? (
        <EmptyState title={hasFilters ? t("pyq.noFilterResults") : t("pyq.emptyTitle")}>
          <p>{hasFilters ? t("pyq.noFilterHelp") : t("pyq.emptyHelp")}</p>
        </EmptyState>
      ) : null}

      {state.status === "ready" && items.length > 0 ? (
        <>
          <p className="results-line" aria-live="polite">
            <span>
              <SearchIcon className="icon-sm" aria-hidden="true" /> {t("pyq.showing", { from: offset + 1, to: offset + items.length })}
            </span>
            <span className="badge badge--neutral">{t("pyq.page", { n: Math.floor(offset / PAGE_SIZE) + 1 })}</span>
          </p>

          <section className="pyq-list" aria-label={t("pyq.listLabel")}>
            {items.map((question) => (
              <QuestionPreview key={question.id} question={question} />
            ))}
          </section>

          <nav className="pagination" aria-label={t("pyq.pagination")}>
            <button type="button" className="btn" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>
              <ArrowLeftIcon />
              {t("pyq.previous")}
            </button>
            <span className="pagination__status">{t("pyq.page", { n: Math.floor(offset / PAGE_SIZE) + 1 })}</span>
            <button type="button" className="btn" disabled={!hasNext} onClick={() => setOffset(offset + PAGE_SIZE)}>
              {t("pyq.next")}
              <ArrowRightIcon />
            </button>
          </nav>
        </>
      ) : null}
    </div>
  );
}

export function PyqDetailPage() {
  const { questionId = "" } = useParams();
  const { t } = useI18n();
  const { client, epoch } = useStudy();
  const { state, reload } = useAsync((signal) => client.getPyq(questionId, signal), [client, questionId, epoch]);

  return (
    <div className="page">
      <p className="breadcrumb">
        <Link to="/pyqs">
          <ArrowLeftIcon />
          {t("pyq.backToList")}
        </Link>
      </p>

      <header className="page-hero">
        <p className="eyebrow">{t("pyq.sectionLabel")}</p>
        <h1>{t("pyq.detailTitle")}</h1>
      </header>

      {state.status === "loading" ? <Loading label={t("pyq.loadingDetail")} /> : null}
      {state.status === "error" ? <ErrorState error={state.error} onRetry={reload} /> : null}

      {state.status === "ready" ? (
        <>
          <QuestionPreview question={state.data} link={false} />
          <ArticlePractice key={questionId} articleId={questionId} source="pyq" />
        </>
      ) : null}
    </div>
  );
}
