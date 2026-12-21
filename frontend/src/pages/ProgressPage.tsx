import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArticleLink } from "../components/ArticleLink";
import { EmptyState, ErrorState, Loading } from "../components/StatusViews";
import { useI18n } from "../i18n/I18nProvider";
import { formatNumber, percent } from "../lib/format";
import { subjectLabel } from "../lib/lang";
import { useStudy } from "../state/StudyProvider";

const WEAK_BELOW = 60;

export default function ProgressPage() {
  const { t, lang } = useI18n();
  const { progress, progressStatus, progressError, refreshProgress } = useStudy();

  useEffect(() => {
    void refreshProgress();
  }, [refreshProgress]);

  if (progressStatus === "loading" && !progress) return (<><h1>{t("progress.title")}</h1><Loading /></>);
  if (!progress) {
    return (
      <>
        <h1>{t("progress.title")}</h1>
        {progressError ? <ErrorState error={progressError} onRetry={() => void refreshProgress()} /> : <Loading />}
      </>
    );
  }

  const overall = percent(progress.correct, progress.attempted);
  const weak = progress.subjects.filter((s) => {
    const p = percent(s.correct, s.attempted);
    return p !== null && p < WEAK_BELOW;
  });

  return (
    <>
      <h1>{t("progress.title")}</h1>
      {progressStatus === "error" && progressError ? <ErrorState error={progressError} onRetry={() => void refreshProgress()} /> : null}

      <section className="card" aria-labelledby="p-overall">
        <h2 id="p-overall">{t("progress.accuracy")}</h2>
        <dl className="stats">
          <div><dt>{t("progress.attempted")}</dt><dd>{formatNumber(progress.attempted, lang)}</dd></div>
          <div><dt>{t("progress.correct")}</dt><dd>{formatNumber(progress.correct, lang)}</dd></div>
          <div><dt>{t("progress.accuracy")}</dt><dd>{overall === null ? "–" : `${overall}%`}</dd></div>
          <div><dt>{t("progress.due")}</dt><dd>{formatNumber(progress.due_count, lang)}</dd></div>
        </dl>
        {overall === null ? <p className="muted">{t("progress.noAttempts")}</p> : null}
        <div className="actions">
          <Link className="btn" to="/revision">{t("progress.goReview")}</Link>
        </div>
      </section>

      <section className="card" aria-labelledby="p-subjects">
        <h2 id="p-subjects">{t("progress.subjects")}</h2>
        {progress.subjects.length === 0 ? (
          <EmptyState title={t("progress.subjectEmpty")} />
        ) : (
          <ul className="plain-list">
            {progress.subjects.map((s) => {
              const p = percent(s.correct, s.attempted);
              return (
                <li key={s.subject} className="subject-row">
                  <div className="row-between">
                    <strong>{subjectLabel(t, s.subject)}</strong>
                    <span>
                      {p === null ? "–" : `${p}%`} <span className="muted small">({t("progress.subjectRow", { correct: s.correct, attempted: s.attempted })})</span>
                    </span>
                  </div>
                  {p !== null ? (
                    <div className="bar" aria-hidden="true"><div className="bar-fill" style={{ width: `${p}%` }} /></div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card" aria-labelledby="p-weak">
        <h2 id="p-weak">{t("progress.weak")}</h2>
        {weak.length === 0 ? (
          <p className="muted">{t("progress.weakNone")}</p>
        ) : (
          weak.map((s) => (
            <div key={s.subject}>
              <h3>{subjectLabel(t, s.subject)}</h3>
              <p className="small muted">{t("progress.revisit")}</p>
              <ul className="bullets">
                {s.article_ids.map((id) => <li key={id}><ArticleLink articleId={id} /></li>)}
              </ul>
            </div>
          ))
        )}
      </section>
    </>
  );
}
