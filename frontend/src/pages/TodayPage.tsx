import { Link } from "react-router-dom";
import { ResetDemoButton } from "../components/ResetDemoButton";
import { EmptyState, ErrorState, Loading } from "../components/StatusViews";
import { UploadPanel } from "../components/UploadPanel";
import { ArrowRightIcon, BookmarkIcon, ClockIcon, NewspaperIcon, RepeatIcon, TargetIcon } from "../components/icons";
import { useI18n } from "../i18n/I18nProvider";
import { formatCalendarDate, formatNumber } from "../lib/format";
import { useAsync } from "../state/useAsync";
import { useStudy } from "../state/StudyProvider";

/**
 * Mock-mode home: a bento dashboard. One dark "ink" tile carries the current
 * edition and its primary action; the rest are solid surface tiles at
 * different spans so the page does not read as a stack of identical cards.
 */
export default function TodayPage() {
  const { t, lang } = useI18n();
  const { client, mock, bookmarkIds, bookmarksStatus, progress, progressStatus, epoch } = useStudy();
  const editions = useAsync((signal) => client.listEditions(signal), [client, epoch]);

  const sorted =
    editions.state.status === "ready"
      ? [...editions.state.data.items].sort((a, b) => b.date.localeCompare(a.date))
      : [];
  const latest = sorted[0];
  const statsFailed = progressStatus === "error" || bookmarksStatus === "error";
  const dash = "–";
  const savedCount = bookmarksStatus === "ready" ? formatNumber(bookmarkIds.size, lang) : dash;
  const dueCount = progress ? formatNumber(progress.due_count, lang) : dash;

  return (
    <div className="page">
      <header className="page-hero">
        <p className="eyebrow">{t("app.name")}</p>
        <h1>{t("today.title")}</h1>
        <p className="lead">{t("today.intro")}</p>
      </header>

      {statsFailed ? (
        <p role="alert" className="error-text small">
          {t("today.statsError")}
        </p>
      ) : null}

      <div className="bento">
        <section
          className="tile tile--ink bento__span-7"
          {...(latest ? { "aria-labelledby": "today-edition-h" } : { "aria-label": t("today.latest") })}
        >
          <div className="tile__row">
            <p className="tile__label">{t("today.latest")}</p>
            {latest ? (
              <span className="badge" lang={latest.language === "hi" ? "hi" : "en"}>
                {latest.publication}
              </span>
            ) : null}
          </div>

          {editions.state.status === "loading" ? <Loading /> : null}
          {editions.state.status === "error" ? (
            <ErrorState error={editions.state.error} onRetry={editions.reload} />
          ) : null}
          {editions.state.status === "ready" && !latest ? <EmptyState title={t("today.noEditions")} /> : null}

          {latest ? (
            <>
              <h2 id="today-edition-h" style={{ margin: 0 }}>
                {formatCalendarDate(latest.date, lang)}
              </h2>
              <div className="tile__row" style={{ alignItems: "flex-end", gap: "var(--s-4)" }}>
                <p className="tile__value">{formatNumber(latest.article_count, lang)}</p>
                <p className="tile__hint" style={{ maxWidth: "22ch" }}>
                  {t("today.articleCount", { n: latest.article_count })}
                </p>
              </div>
              <div className="tile__foot">
                <div className="actions">
                  <Link className="btn btn-primary" to={`/edition/${encodeURIComponent(latest.id)}`}>
                    {mock ? t("today.openSample") : t("today.openLatest")}
                  </Link>
                  <Link className="btn btn-quiet" to="/saved">
                    <BookmarkIcon />
                    {t("today.viewSaved")}
                  </Link>
                  <Link className="btn btn-quiet" to="/revision">
                    <RepeatIcon />
                    {t("today.startRevision")}
                  </Link>
                  <ResetDemoButton />
                </div>
              </div>
            </>
          ) : null}
        </section>

        <UploadPanel className="tile bento__span-5 upload upload-card" />

        <section className="tile bento__span-4" aria-labelledby="today-due-h">
          <p className="tile__label" id="today-due-h">
            {t("today.stat.due")}
          </p>
          <p className="tile__value">{dueCount}</p>
          <p className="tile__hint">{t("today.startRevision")}</p>
          <div className="tile__foot">
            <Link className="btn btn-quiet btn-sm" to="/revision">
              <RepeatIcon />
              {t("today.startRevision")}
            </Link>
          </div>
        </section>

        <section className="tile bento__span-4" aria-labelledby="today-saved-h">
          <p className="tile__label" id="today-saved-h">
            {t("today.stat.saved")}
          </p>
          <p className="tile__value">{savedCount}</p>
          <p className="tile__hint">{t("nav.saved")}</p>
          <div className="tile__foot">
            <Link className="btn btn-quiet btn-sm" to="/saved">
              <BookmarkIcon />
              {t("today.viewSaved")}
            </Link>
          </div>
        </section>

        <section className="tile bento__span-4" aria-labelledby="today-practice-h">
          <p className="tile__label" id="today-practice-h">
            {t("today.stat.practice")}
          </p>
          <p className="tile__value">{progress && progress.attempted > 0 ? formatNumber(progress.correct, lang) : dash}</p>
          <p className="tile__hint">
            {progress
              ? progress.attempted > 0
                ? t("today.practiceValue", { correct: progress.correct, attempted: progress.attempted })
                : t("today.practiceNone")
              : t("today.stat.practice")}
          </p>
        </section>

        {sorted.length > 0 ? (
          <section className="tile bento__span-7" aria-labelledby="today-list-h">
            <div className="tile__row">
              <h2 id="today-list-h" style={{ fontSize: "var(--text-lg)", margin: 0 }}>
                {t("today.editions")}
              </h2>
              <span className="tile__label">{formatNumber(sorted.length, lang)}</span>
            </div>
            <ul className="tile__list">
              {sorted.map((e) => (
                <li key={e.id}>
                  <span style={{ minWidth: 0 }}>
                    <strong lang={e.language === "hi" ? "hi" : "en"} style={{ display: "block" }}>
                      {e.publication}
                    </strong>
                    <span className="muted small">
                      {formatCalendarDate(e.date, lang)} · {t("today.articleCount", { n: e.article_count })}
                    </span>
                  </span>
                  <Link
                    className="btn btn-quiet btn-sm"
                    to={`/edition/${encodeURIComponent(e.id)}`}
                    aria-label={`${t("today.openEdition")}: ${e.publication}`}
                  >
                    {t("today.openEdition")}
                    <ArrowRightIcon />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="tile tile--quiet bento__span-5" aria-labelledby="today-study-h">
          <h2 id="today-study-h" style={{ fontSize: "var(--text-lg)", margin: 0 }}>
            {t("today.study")}
          </h2>
          <p className="tile__hint">{t("today.verifiedNote")}</p>
          <ul className="tile__list">
            <li>
              <Link className="inline-link" to="/pyqs" aria-label={t("today.openPyqs")}>
                <NewspaperIcon className="icon-sm" />
                {t("nav.pyqs")}
              </Link>
              <ClockIcon className="icon-sm muted" aria-hidden="true" />
            </li>
            <li>
              <Link className="inline-link" to="/revision" aria-label={t("today.openRevision")}>
                <RepeatIcon className="icon-sm" />
                {t("nav.revision")}
              </Link>
              <span className="tile__label">{t("today.stat.due")}</span>
            </li>
            <li>
              <Link className="inline-link" to="/progress" aria-label={t("today.openProgress")}>
                <TargetIcon className="icon-sm" />
                {t("nav.progress")}
              </Link>
              <ArrowRightIcon className="icon-sm muted" aria-hidden="true" />
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
