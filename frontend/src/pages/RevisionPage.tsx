import { ReviewSession } from "../components/ReviewSession";
import { ErrorState, Loading } from "../components/StatusViews";
import { useI18n } from "../i18n/I18nProvider";
import { useStudy } from "../state/StudyProvider";
import { useAsync } from "../state/useAsync";

export default function RevisionPage() {
  const { t } = useI18n();
  const { client, epoch, progress } = useStudy();
  const { state, reload } = useAsync((signal) => client.getDueReviews(signal), [client, epoch]);

  return (
    <div className="page">
      <header className="page-hero">
        <h1>{t("review.title")}</h1>
        <p className="muted">{t("review.dueCount", { n: progress?.due_count ?? (state.status === "ready" ? state.data.items.length : 0) })}</p>
      </header>

      {state.status === "loading" ? <Loading /> : null}
      {state.status === "error" ? <ErrorState error={state.error} onRetry={reload} /> : null}

      {state.status === "ready" ? (
        <ReviewSession
          cards={state.data.items}
          emptyTitle={t("review.done")}
          emptyHelp={t("review.doneHelp")}
          doneTitle={t("review.done")}
          doneHelp={t("review.doneHelp")}
        />
      ) : null}
    </div>
  );
}
