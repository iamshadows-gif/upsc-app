import { Link, useParams } from "react-router-dom";
import { MainsPractice } from "../components/MainsPractice";
import { McqPractice } from "../components/McqPractice";
import { AiBadge } from "../components/Provenance";
import { ErrorState, Loading } from "../components/StatusViews";
import { ArrowLeftIcon, BookIcon, QuotesIcon } from "../components/icons";
import { useI18n } from "../i18n/I18nProvider";
import { useStudy } from "../state/StudyProvider";
import { useAsync } from "../state/useAsync";

export default function PracticePage() {
  const { articleId = "" } = useParams();
  const { t } = useI18n();
  const { client, epoch } = useStudy();
  const { state, reload } = useAsync((signal) => client.getPractice(articleId, signal), [client, epoch, articleId]);
  const id = encodeURIComponent(articleId);

  return (
    <div className="page">
      <p className="breadcrumb">
        <Link to={`/article/${id}`}>
          <ArrowLeftIcon />
          {t("practice.backToArticle")}
        </Link>
      </p>

      <header className="page-hero">
        <div className="cluster">
          <AiBadge />
          <span className="badge badge--neutral">{t("practice.generatedShort")}</span>
        </div>
        <h1>{t("practice.title")}</h1>
        <p className="notice notice--ai" role="note">
          {t("practice.generated")}
        </p>
      </header>

      <div className="split split--aside">
        <div className="split__main stack">
          {state.status === "loading" ? <Loading /> : null}
          {state.status === "error" ? <ErrorState error={state.error} onRetry={reload} /> : null}

          {state.status === "ready" ? (
            <>
              <section aria-labelledby="mcq-h" className="stack-sm">
                <h2 id="mcq-h">
                  <BookIcon className="icon-sm" aria-hidden="true" /> {t("practice.mcqHeading")}
                </h2>
                <McqPractice mcqs={state.data.mcqs} />
              </section>

              <section aria-labelledby="mains-h" className="stack-sm">
                <h2 id="mains-h">
                  <QuotesIcon className="icon-sm" aria-hidden="true" /> {t("mains.heading")}
                </h2>
                <MainsPractice prompts={state.data.mains} />
              </section>
            </>
          ) : null}
        </div>

        <aside className="split__aside split__aside--optional">
          <nav className="card study-card" aria-label={t("practice.onThisPage")}>
            <h2>{t("practice.onThisPage")}</h2>
            <ol className="toc" style={{ borderTop: 0, marginTop: "0.5rem", paddingTop: 0 }}>
              <li>
                <a href="#mcq-h">{t("practice.mcqHeading")}</a>
              </li>
              <li>
                <a href="#mains-h">{t("mains.heading")}</a>
              </li>
            </ol>
            <p className="muted tiny" style={{ marginTop: "0.75rem" }}>
              {t("provenance.aiHelp")}
            </p>
          </nav>
        </aside>
      </div>
    </div>
  );
}
