import { Link } from "react-router-dom";
import { ResetDemoButton } from "../components/ResetDemoButton";
import { EmptyState, ErrorState, Loading } from "../components/StatusViews";
import { UploadPanel } from "../components/UploadPanel";
import { BookmarkIcon, ClockIcon, NewspaperIcon, RepeatIcon, TargetIcon } from "../components/icons";
import { useI18n } from "../i18n/I18nProvider";
import { formatCalendarDate, formatNumber } from "../lib/format";
import { useAsync } from "../state/useAsync";
import { useStudy } from "../state/StudyProvider";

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

  return (
    <div className="page">
      <header className="page-hero">
        <p className="eyebrow">{t("app.name")}</p>
        <h1>{t("today.title")}</h1>
        <p className="lead">{t("today.intro")}</p>
      </header>

      <div className="today-grid">
        <div className="stack">
          <section className="card card--accent" aria-labelledby="today-edition-h">
            <div className="card-head">
              <div className="card-head__text">
                <h2 id="today-edition-h">{t("today.latest")}</h2>
                {latest ? (
                  <p lang={latest.language === "hi" ? "hi" : "en"}>{latest.publication}</p>
                ) : null}
              </div>
            </div>

            {editions.state.status === "loading" ? <Loading /> : null}
            {editions.state.status === "error" ? <ErrorState error={editions.state.error} onRetry={editions.reload} /> : null}
            {editions.state.status === "ready" && !latest ? <EmptyState title={t("today.noEditions")} /> : null}

            {latest ? (
              <>
                <dl className="stats">
                  <div>
                    <dt>
                      <ClockIcon className="icon-sm" aria-hidden="true" /> {t("today.stat.date")}
                    </dt>
                    <dd>{formatCalendarDate(latest.date, lang)}</dd>
                  </div>
                  <div>
                    <dt>
                      <NewspaperIcon className="icon-sm" aria-hidden="true" /> {t("today.stat.articles")}
                    </dt>
                    <dd>{formatNumber(latest.article_count, lang)}</dd>
                  </div>
                  <div>
                    <dt>
                      <BookmarkIcon className="icon-sm" aria-hidden="true" /> {t("today.stat.saved")}
                    </dt>
                    <dd>{bookmarksStatus === "ready" ? formatNumber(bookmarkIds.size, lang) : dash}</dd>
                  </div>
                  <div>
                    <dt>
                      <TargetIcon className="icon-sm" aria-hidden="true" /> {t("today.stat.practice")}
                    </dt>
                    <dd>
                      {progress
                        ? progress.attempted > 0
                          ? t("today.practiceValue", { correct: progress.correct, attempted: progress.attempted })
                          : t("today.practiceNone")
                        : dash}
                    </dd>
                  </div>
                  <div>
                    <dt>
                      <RepeatIcon className="icon-sm" aria-hidden="true" /> {t("today.stat.due")}
                    </dt>
                    <dd>{progress ? formatNumber(progress.due_count, lang) : dash}</dd>
                  </div>
                </dl>

                {statsFailed ? <p role="alert" className="error-text small">{t("today.statsError")}</p> : null}

                <div className="actions" style={{ marginTop: "1.25rem" }}>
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
              </>
            ) : null}
          </section>

          {sorted.length > 0 ? (
            <section className="card" aria-labelledby="today-list-h">
              <div className="card-head">
                <div className="card-head__text">
                  <h2 id="today-list-h">{t("today.editions")}</h2>
                </div>
              </div>
              <div className="edition-list">
                {sorted.map((e) => (
                  <div key={e.id} className="edition-row">
                    <span className="edition-row__body">
                      <strong lang={e.language === "hi" ? "hi" : "en"}>{e.publication}</strong>
                      <span className="muted small" style={{ display: "block" }}>
                        {formatCalendarDate(e.date, lang)} · {t("today.articleCount", { n: e.article_count })}
                      </span>
                    </span>
                    <Link
                      className="btn btn-sm"
                      to={`/edition/${encodeURIComponent(e.id)}`}
                      aria-label={`${t("today.openEdition")}: ${e.publication}`}
                    >
                      {t("today.openEdition")}
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <aside className="split__aside">
          <UploadPanel />
        </aside>
      </div>
    </div>
  );
}
