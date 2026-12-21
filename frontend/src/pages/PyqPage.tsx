import { Link, useParams } from "react-router-dom";
import { LText } from "../components/LText";
import { PyqCard } from "../components/PyqCard";
import { EmptyState, ErrorState, Loading } from "../components/StatusViews";
import { useI18n } from "../i18n/I18nProvider";
import { splitPyqs } from "../lib/pyq";
import { useStudy } from "../state/StudyProvider";
import { useAsync } from "../state/useAsync";

export default function PyqPage() {
  const { articleId = "" } = useParams();
  const { t } = useI18n();
  const { client, epoch } = useStudy();
  const { state, reload } = useAsync((signal) => client.getArticle(articleId, signal), [client, articleId, epoch]);
  const id = encodeURIComponent(articleId);

  return (
    <>
      <p><Link to={`/article/${id}`}>← {t("practice.backToArticle")}</Link></p>
      <h1>{t("pyq.title")}</h1>
      {state.status === "loading" ? <Loading /> : null}
      {state.status === "error" ? <ErrorState error={state.error} onRetry={reload} /> : null}
      {state.status === "ready" ? (
        <>
          <p className="muted"><LText value={state.data.title} /></p>
          <p className="notice">{t("pyq.intro")}</p>
          {(() => {
            const { verified, withheld } = splitPyqs(state.data.pyqs);
            return (
              <>
                {verified.length === 0 ? (
                  <EmptyState title={t("pyq.none")}>
                    <p className="muted">{t("pyq.noneHelp")}</p>
                  </EmptyState>
                ) : (
                  <section aria-label={t("pyq.listLabel")}>
                    {verified.map((p) => <PyqCard key={p.id} pyq={p} />)}
                  </section>
                )}
                {withheld > 0 ? <p className="small muted" role="note">{t("pyq.withheld", { n: withheld })}</p> : null}
              </>
            );
          })()}
          <p><Link to={`/article/${id}/practice`}>{t("pyq.toPractice")}</Link></p>
        </>
      ) : null}
    </>
  );
}
