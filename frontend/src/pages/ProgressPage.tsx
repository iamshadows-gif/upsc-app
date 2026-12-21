import { useEffect, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArticleLink } from "../components/ArticleLink";
import { EmptyState, ErrorState, Loading } from "../components/StatusViews";
import { ChartIcon, RepeatIcon, TargetIcon } from "../components/icons";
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

  if (progressStatus === "loading" && !progress) {
    return (
      <div className="page">
        <header className="page-hero">
          <h1>{t("progress.title")}</h1>
        </header>
        <Loading />
      </div>
    );
  }

  if (!progress) {
    return (
      <div className="page">
        <header className="page-hero">
          <h1>{t("progress.title")}</h1>
        </header>
        {progressError ? (
          <ErrorState error={progressError} onRetry={() => void refreshProgress()} />
        ) : (
          <Loading />
        )}
      </div>
    );
  }

  const overall = percent(progress.correct, progress.attempted);
  const weak = progress.subjects.filter((s) => {
    const p = percent(s.correct, s.attempted);
    return p !== null && p < WEAK_BELOW;
  });

  return (
    <div className="page">
      <header className="page-hero">
        <h1>{t("progress.title")}</h1>
        <p className="lead">{t("progress.intro")}</p>
      </header>

      {progressStatus === "error" && progressError ? (
        <ErrorState error={progressError} onRetry={() => void refreshProgress()} />
      ) : null}

      <div className="split split--aside">
        <div className="split__main stack">
          <section className="card" aria-labelledby="p-overall">
            <div className="card-head">
              <div className="card-head__text">
                <h2 id="p-overall">
                  <TargetIcon className="icon-sm" aria-hidden="true" /> {t("progress.accuracy")}
                </h2>
              </div>
              <Link className="btn btn-sm btn-quiet" to="/revision">
                <RepeatIcon />
                {t("progress.goReview")}
              </Link>
            </div>

            <div className="accuracy-hero">
              <div
                className="accuracy-ring"
                aria-hidden="true"
                style={{ "--value": overall ?? 0 } as CSSProperties}
              >
                <span className="accuracy-ring__label">{overall === null ? "–" : `${overall}%`}</span>
                <span className="accuracy-ring__caption">{t("progress.accuracy")}</span>
              </div>

              <dl className="stats" style={{ flex: 1 }}>
                <div>
                  <dt>{t("progress.attempted")}</dt>
                  <dd>{formatNumber(progress.attempted, lang)}</dd>
                </div>
                <div>
                  <dt>{t("progress.correct")}</dt>
                  <dd>{formatNumber(progress.correct, lang)}</dd>
                </div>
                <div>
                  <dt>{t("progress.accuracy")}</dt>
                  <dd>{overall === null ? "–" : `${overall}%`}</dd>
                </div>
                <div>
                  <dt>{t("progress.due")}</dt>
                  <dd>{formatNumber(progress.due_count, lang)}</dd>
                </div>
              </dl>
            </div>

            {overall === null ? <p className="muted" style={{ marginTop: "1rem" }}>{t("progress.noAttempts")}</p> : null}
          </section>

          <section className="card" aria-labelledby="p-subjects">
            <div className="card-head">
              <div className="card-head__text">
                <h2 id="p-subjects">
                  <ChartIcon className="icon-sm" aria-hidden="true" /> {t("progress.subjects")}
                </h2>
              </div>
            </div>
            {progress.subjects.length === 0 ? (
              <EmptyState title={t("progress.subjectEmpty")} />
            ) : (
              <ul className="plain-list">
                {progress.subjects.map((s) => {
                  const p = percent(s.correct, s.attempted);
                  return (
                    <li key={s.subject} className="subject-row">
                      <div className="spread">
                        <strong>{subjectLabel(t, s.subject)}</strong>
                        <span>
                          {p === null ? "–" : `${p}%`}{" "}
                          <span className="muted small">
                            ({t("progress.subjectRow", { correct: s.correct, attempted: s.attempted })})
                          </span>
                        </span>
                      </div>
                      {p !== null ? (
                        <div className="bar" aria-hidden="true">
                          <div className="bar__fill" style={{ width: `${p}%` }} />
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="split__aside">
          <section className="card" aria-labelledby="p-weak">
            <div className="card-head">
              <div className="card-head__text">
                <h2 id="p-weak">{t("progress.weak")}</h2>
              </div>
            </div>
            {weak.length === 0 ? (
              <p className="muted">{t("progress.weakNone")}</p>
            ) : (
              <div className="stack">
                {weak.map((s) => (
                  <div key={s.subject}>
                    <h3>{subjectLabel(t, s.subject)}</h3>
                    <p className="small muted">{t("progress.revisit")}</p>
                    <ul className="bullets">
                      {s.article_ids.map((id) => (
                        <li key={id}>
                          <ArticleLink articleId={id} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
