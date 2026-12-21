import { useEffect, useId, useState } from "react";
import { Link, useNavigationType, useParams, useSearchParams } from "react-router-dom";
import { LText } from "../components/LText";
import { EmptyState, ErrorState, Loading } from "../components/StatusViews";
import { ArrowLeftIcon, ChevronDownIcon, FilterIcon, SearchIcon } from "../components/icons";
import type { MessageKey } from "../i18n/en";
import { useI18n } from "../i18n/I18nProvider";
import { formatCalendarDate } from "../lib/format";
import { languageName, subjectLabel } from "../lib/lang";
import { useIsNarrow } from "../lib/media";
import { loadFilters, saveFilters } from "../state/storage";
import { useStudy } from "../state/StudyProvider";
import { useAsync } from "../state/useAsync";
import type { ArticleSummary } from "../types/api";

const norm = (s: string) => s.toLocaleLowerCase().normalize("NFC");

export default function EditionPage() {
  const { editionId = "" } = useParams();
  const { t, lang } = useI18n();
  const { client, bookmarkIds, epoch } = useStudy();
  const [urlParams, setUrlParams] = useSearchParams();
  const { state, reload } = useAsync((signal) => client.getEdition(editionId, signal), [client, editionId, epoch]);
  const narrow = useIsNarrow();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const panelId = useId();

  // Filters live in the URL; they are mirrored to sessionStorage so coming back from an article restores them.
  const params = urlParams.toString() ? urlParams : new URLSearchParams(loadFilters(editionId));
  const [q, setQ] = useState(() => params.get("q") ?? "");
  const navigationType = useNavigationType();
  useEffect(() => {
    if (navigationType !== "REPLACE") {
      const next = urlParams.toString() ? urlParams : new URLSearchParams(loadFilters(editionId));
      setQ(next.get("q") ?? "");
    }
  }, [editionId, navigationType, urlParams]);
  useEffect(() => {
    // Filters are always visible on wide screens; on phones they open on demand.
    setFiltersOpen(!narrow);
  }, [narrow]);
  const subject = params.get("subject") ?? "";
  const gs = params.get("gs") ?? "";
  const rel = params.get("rel") ?? "";
  const savedOnly = params.get("saved") === "1";
  const hasFilters = !!(q || subject || gs || rel || savedOnly);
  const activeCount = [q, subject, gs, rel, savedOnly ? "1" : ""].filter(Boolean).length;
  const showFilters = !narrow || filtersOpen;

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (key === "q") setQ(value);
    else if (q) next.set("q", q);
    else next.delete("q");
    if (value) next.set(key, value);
    else next.delete(key);
    saveFilters(editionId, next.toString());
    setUrlParams(next, { replace: true });
  };
  const clear = () => {
    setQ("");
    saveFilters(editionId, "");
    setUrlParams(new URLSearchParams(), { replace: true });
  };

  const articles = state.status === "ready" ? state.data.articles : [];
  const subjects = [...new Set(articles.map((a) => a.subject))].sort();
  const papers = [...new Set(articles.flatMap((a) => a.gs_papers))].sort();

  const ranked = articles.map((a, i) => ({ a, rank: i + 1 }));
  const needle = norm(q.trim());
  const visible = ranked.filter(({ a }) => {
    if (needle && !norm(a.title.en ?? "").includes(needle) && !norm(a.title.hi ?? "").includes(needle)) return false;
    if (subject && a.subject !== subject) return false;
    if (gs && !a.gs_papers.includes(gs)) return false;
    if (rel && a.relevance !== rel) return false;
    if (savedOnly && !bookmarkIds.has(a.id)) return false;
    return true;
  });

  return (
    <div className="page">
      <p className="breadcrumb">
        <Link to="/">
          <ArrowLeftIcon />
          {t("edition.back")}
        </Link>
      </p>

      {state.status === "loading" ? <Loading /> : null}
      {state.status === "error" ? <ErrorState error={state.error} onRetry={reload} /> : null}

      {state.status === "ready" ? (
        <>
          <header className="page-hero edition-hero">
            <div className="edition-hero__title">
              <p className="eyebrow" lang={state.data.edition.language === "hi" ? "hi" : "en"}>
                {state.data.edition.publication}
              </p>
              <h1>{t("edition.title")}</h1>
            </div>
            <p className="edition-hero__date">{formatCalendarDate(state.data.edition.date, lang)}</p>
            <div className="page-hero__meta">
              <span className="badge badge--accent">
                {t("today.articleCount", { n: state.data.edition.article_count })}
              </span>
              <span className="badge badge--neutral">
                {t("pyq.originalLanguage", { lang: languageName(t, state.data.edition.language) })}
              </span>
            </div>
          </header>

          {articles.length === 0 ? (
            <EmptyState title={t("edition.noArticles")} />
          ) : (
            <>
              {/* One slim toolbar instead of a tall stack of full-width fields. */}
              <form className="filters" role="search" aria-label={t("edition.filters")} onSubmit={(e) => e.preventDefault()}>
                {narrow ? (
                  <button
                    type="button"
                    className="filters__toggle"
                    aria-expanded={showFilters}
                    aria-controls={panelId}
                    onClick={() => setFiltersOpen((open) => !open)}
                  >
                    <FilterIcon className="icon-sm" aria-hidden="true" />
                    {t("edition.filters")}
                    {activeCount > 0 ? (
                      <span className="filters__count" aria-hidden="true">
                        {activeCount}
                      </span>
                    ) : null}
                    <ChevronDownIcon className="icon-sm filters__toggle-icon" aria-hidden="true" />
                  </button>
                ) : null}

                <div id={panelId} className="filters__panel" hidden={!showFilters}>
                  <div className="filters__search">
                    <span className="filters__search-icon" aria-hidden="true">
                      <SearchIcon className="icon-sm" />
                    </span>
                    <label className="visually-hidden" htmlFor="f-q">
                      {t("edition.search")}
                    </label>
                    <input
                      id="f-q"
                      type="search"
                      value={q}
                      placeholder={t("edition.searchPlaceholder")}
                      onChange={(e) => setFilter("q", e.target.value)}
                    />
                  </div>

                  <div className="filters__field">
                    <label className="filters__label" htmlFor="f-subject">
                      {t("edition.subject")}
                    </label>
                    <select
                      id="f-subject"
                      className="filters__select"
                      value={subject}
                      onChange={(e) => setFilter("subject", e.target.value)}
                    >
                      <option value="">{t("edition.all")}</option>
                      {subjects.map((s) => (
                        <option key={s} value={s}>
                          {subjectLabel(t, s)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="filters__field">
                    <label className="filters__label" htmlFor="f-gs">
                      {t("edition.gs")}
                    </label>
                    <select id="f-gs" className="filters__select" value={gs} onChange={(e) => setFilter("gs", e.target.value)}>
                      <option value="">{t("edition.all")}</option>
                      {papers.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="filters__field">
                    <label className="filters__label" htmlFor="f-rel">
                      {t("edition.relevance")}
                    </label>
                    <select id="f-rel" className="filters__select" value={rel} onChange={(e) => setFilter("rel", e.target.value)}>
                      <option value="">{t("edition.all")}</option>
                      {(["high", "medium", "low"] as const).map((r) => (
                        <option key={r} value={r}>
                          {t(`relevance.filter${r[0].toUpperCase()}${r.slice(1)}` as MessageKey)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="check filters__check">
                    <input
                      type="checkbox"
                      checked={savedOnly}
                      onChange={(e) => setFilter("saved", e.target.checked ? "1" : "")}
                    />
                    <span>{t("edition.savedOnly")}</span>
                  </label>

                  <button
                    type="button"
                    className="btn btn-quiet btn-sm filters__clear"
                    onClick={clear}
                    disabled={!hasFilters}
                  >
                    {t("edition.clear")}
                  </button>
                </div>
              </form>

              <p className="results-line" role="status" aria-live="polite">
                <span>{t("edition.results", { shown: visible.length, total: articles.length })}</span>
                {hasFilters ? (
                  <span className="badge badge--neutral">
                    <FilterIcon className="icon-sm" aria-hidden="true" />
                    {t("edition.filters")}
                  </span>
                ) : null}
              </p>

              {visible.length === 0 ? (
                <EmptyState title={t("edition.noResults")}>
                  <p className="muted small">{t("edition.noResultsHelp")}</p>
                </EmptyState>
              ) : (
                <ol className="story-grid" aria-label={t("edition.list")}>
                  {visible.map(({ a, rank }, index) => (
                    <Story
                      key={a.id}
                      article={a}
                      rank={rank}
                      lead={index === 0}
                      saved={bookmarkIds.has(a.id)}
                      editionLanguage={state.data.edition.language}
                    />
                  ))}
                </ol>
              )}
            </>
          )}
        </>
      ) : null}
    </div>
  );
}

/** A headline row: first match is the lead story, the rest sit in a two-column grid. */
function Story({
  article: a,
  rank,
  lead,
  saved,
  editionLanguage,
}: {
  article: ArticleSummary;
  rank: number;
  lead: boolean;
  saved: boolean;
  editionLanguage: string;
}) {
  const { t } = useI18n();
  return (
    <li className={lead ? "story story--lead" : "story"}>
      <div className="story__top">
        <span className="story__index" aria-label={t("edition.rank", { n: rank })}>
          {String(rank).padStart(2, "0")}
        </span>
        <ul className="story__tags">
          <li>
            <span className={`badge chip-rel-${a.relevance}`}>{t(`relevance.${a.relevance}` as MessageKey)}</span>
          </li>
          <li>
            <span className="badge badge--neutral">{subjectLabel(t, a.subject)}</span>
          </li>
          {a.gs_papers.map((p) => (
            <li key={p}>
              <span className="badge badge--neutral">{p}</span>
            </li>
          ))}
          {saved ? (
            <li>
              <span className="badge badge--warn" aria-label={t("nav.saved")}>
                ★
              </span>
            </li>
          ) : null}
        </ul>
      </div>

      <h2 className="story__title">
        <Link to={`/article/${encodeURIComponent(a.id)}`}>
          <LText value={a.title} />
        </Link>
      </h2>

      <p className="story__dek">
        <LText value={a.reason} />
      </p>

      <ul className="story__byline">
        <li>
          <LText value={a.topic} />
        </li>
        <li>{t("edition.page", { n: a.source.page })}</li>
        <li>{t("pyq.originalLanguage", { lang: languageName(t, editionLanguage) })}</li>
      </ul>
    </li>
  );
}
