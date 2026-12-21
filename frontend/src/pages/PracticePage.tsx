import { Link, useParams } from "react-router-dom";
import { MainsPractice } from "../components/MainsPractice";
import { McqPractice } from "../components/McqPractice";
import { ErrorState, Loading } from "../components/StatusViews";
import { useI18n } from "../i18n/I18nProvider";
import { useStudy } from "../state/StudyProvider";
import { useAsync } from "../state/useAsync";

export default function PracticePage() {
  const { articleId = "" } = useParams();
  const { t } = useI18n();
  const { client, epoch } = useStudy();
  const { state, reload } = useAsync((signal) => client.getPractice(articleId, signal), [client, articleId, epoch]);
  const id = encodeURIComponent(articleId);

  return (
    <>
      <p><Link to={`/article/${id}`}>← {t("practice.backToArticle")}</Link></p>
      <h1>{t("practice.title")}</h1>
      <p className="notice" role="note"><span className="chip chip-generated">{t("practice.generated")}</span></p>
      {state.status === "loading" ? <Loading /> : null}
      {state.status === "error" ? <ErrorState error={state.error} onRetry={reload} /> : null}
      {state.status === "ready" ? (
        <>
          <section aria-labelledby="mcq-h">
            <h2 id="mcq-h">{t("practice.mcqHeading")}</h2>
            <McqPractice mcqs={state.data.mcqs} />
          </section>
          <section aria-labelledby="mains-h">
            <h2 id="mains-h">{t("mains.heading")}</h2>
            <MainsPractice prompts={state.data.mains} />
          </section>
        </>
      ) : null}
    </>
  );
}
