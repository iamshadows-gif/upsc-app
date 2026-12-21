import { Link, useParams } from "react-router-dom";
import { LText } from "../components/LText";
import { ReviewSession } from "../components/ReviewSession";
import { ErrorState, Loading } from "../components/StatusViews";
import { ArrowLeftIcon } from "../components/icons";
import { useI18n } from "../i18n/I18nProvider";
import { useStudy } from "../state/StudyProvider";
import { useAsync } from "../state/useAsync";

export default function CardsPage() {
  const { articleId = "" } = useParams();
  const { t } = useI18n();
  const { client, epoch } = useStudy();
  const { state, reload } = useAsync((signal) => client.getArticle(articleId, signal), [client, epoch, articleId]);

  return (
    <div className="page">
      <p className="breadcrumb">
        <Link to={`/article/${encodeURIComponent(articleId)}`}>
          <ArrowLeftIcon />
          {t("practice.backToArticle")}
        </Link>
      </p>

      <header className="page-hero">
        <p className="eyebrow">{t("review.title")}</p>
        <h1>{t("review.cardsTitle")}</h1>
        {state.status === "ready" ? (
          <p className="muted">
            <LText value={state.data.title} />
          </p>
        ) : null}
      </header>

      {state.status === "loading" ? <Loading /> : null}
      {state.status === "error" ? <ErrorState error={state.error} onRetry={reload} /> : null}
      {state.status === "ready" ? (
        <ReviewSession
          cards={state.data.cards}
          emptyTitle={t("review.cardsEmpty")}
          doneTitle={t("review.done")}
          doneHelp={t("review.cardsDone")}
        />
      ) : null}
    </div>
  );
}
