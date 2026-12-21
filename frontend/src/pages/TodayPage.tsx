import { Link } from "react-router-dom";
import { ErrorState, EmptyState, Loading } from "../components/StatusViews";
import { ResetDemoButton } from "../components/ResetDemoButton";
import { UploadPanel } from "../components/UploadPanel";
import { useI18n } from "../i18n/I18nProvider";
import { formatCalendarDate, formatNumber } from "../lib/format";
import { useAsync } from "../state/useAsync";
import { useStudy } from "../state/StudyProvider";

export default function TodayPage() {
  const { t, lang } = useI18n();
  const { client, mock, bookmarkIds, bookmarksStatus, progress, progressStatus, epoch } = useStudy();
  const editions = useAsync((signal) => client.listEditions(signal), [client, epoch]);

  const sorted = editions.state.status === "ready" ? [...editions.state.data.items].sort((a, b) => b.date.localeCompare(a.date)) : [];
  const latest = sorted[0];
  const statsFailed = progressStatus === "error" || bookmarksStatus === "error";
  const dash = "–";

  return (
    <>
      <h1>{t("today.title")}</h1>
      <p className="lead">{t("today.intro")}</p>

      <section className="card" aria-labelledby="today-edition-h">
        <h2 id="today-edition-h">{t("today.latest")}</h2>
        {editions.state.status === "loading" ? <Loading /> : null}
        {editions.state.status === "error" ? <ErrorState error={editions.state.error} onRetry={editions.reload} /> : null}
        {editions.state.status === "ready" && !latest ? <EmptyState title={t("today.noEditions")} /> : null}
        {latest ? (
          <>
            <p className="muted" lang={latest.language === "hi" ? "hi" : "en"}>{latest.publication}</p>
            <dl className="stats">
              <div>
                <dt>{t("today.stat.date")}</dt>
                <dd>{formatCalendarDate(latest.date, lang)}</dd>
              </div>
              <div>
                <dt>{t("today.stat.articles")}</dt>
                <dd>{formatNumber(latest.article_count, lang)}</dd>
              </div>
              <div>
                <dt>{t("today.stat.saved")}</dt>
                <dd>{bookmarksStatus === "ready" ? formatNumber(bookmarkIds.size, lang) : dash}</dd>
              </div>
              <div>
                <dt>{t("today.stat.practice")}</dt>
                <dd>
                  {progress
                    ? progress.attempted > 0
                      ? t("today.practiceValue", { correct: progress.correct, attempted: progress.attempted })
                      : t("today.practiceNone")
                    : dash}
                </dd>
              </div>
              <div>
                <dt>{t("today.stat.due")}</dt>
                <dd>{progress ? formatNumber(progress.due_count, lang) : dash}</dd>
              </div>
            </dl>
            {statsFailed ? <p role="alert" className="error-text">{t("today.statsError")}</p> : null}
            <div className="actions">
              <Link className="btn btn-primary" to={`/edition/${encodeURIComponent(latest.id)}`}>
                {mock ? t("today.openSample") : t("today.openLatest")}
              </Link>
              <Link className="btn" to="/saved">{t("today.viewSaved")}</Link>
              <Link className="btn" to="/revision">{t("today.startRevision")}</Link>
              <ResetDemoButton />
            </div>
          </>
        ) : null}
      </section>

      {sorted.length > 0 ? (
        <section className="card" aria-labelledby="today-list-h">
          <h2 id="today-list-h">{t("today.editions")}</h2>
          <ul className="plain-list">
            {sorted.map((e) => (
              <li key={e.id} className="row-between">
                <span>
                  <strong lang={e.language === "hi" ? "hi" : "en"}>{e.publication}</strong>
                  <br />
                  <span className="muted small">
                    {formatCalendarDate(e.date, lang)} · {t("today.articleCount", { n: e.article_count })}
                  </span>
                </span>
                <Link className="btn" to={`/edition/${encodeURIComponent(e.id)}`} aria-label={`${t("today.openEdition")}: ${e.publication}`}>
                  {t("today.openEdition")}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <UploadPanel />
    </>
  );
}
