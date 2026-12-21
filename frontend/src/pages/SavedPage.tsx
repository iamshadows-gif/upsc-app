import { useEffect, useState } from "react";
import { BookmarkButton } from "../components/BookmarkButton";
import { ArticleLink } from "../components/ArticleLink";
import { LText } from "../components/LText";
import { EmptyState, ErrorState, Loading } from "../components/StatusViews";
import { BookmarkIcon } from "../components/icons";
import { useI18n } from "../i18n/I18nProvider";
import { subjectLabel } from "../lib/lang";
import { useStudy } from "../state/StudyProvider";
import type { Article } from "../types/api";

function SavedItem({ articleId }: { articleId: string }) {
  const { t } = useI18n();
  const { lookupArticle, epoch } = useStudy();
  const [article, setArticle] = useState<Article | null>(null);

  useEffect(() => {
    let live = true;
    lookupArticle(articleId).then(
      (a) => live && setArticle(a),
      () => live && setArticle(null),
    );
    return () => {
      live = false;
    };
  }, [articleId, lookupArticle, epoch]);

  return (
    <li className="card card--hover saved-item">
      <h2 className="headline-title">
        <ArticleLink articleId={articleId} />
      </h2>
      {article ? (
        <p className="meta-row">
          <span className="badge badge--neutral">{subjectLabel(t, article.subject)}</span>{" "}
          <span className="muted small">
            <LText value={article.topic} />
          </span>
        </p>
      ) : null}
      <div className="actions">
        <BookmarkButton articleId={articleId} />
      </div>
    </li>
  );
}

export default function SavedPage() {
  const { t } = useI18n();
  const { bookmarkIds, bookmarksStatus, bookmarksError, refreshBookmarks } = useStudy();
  const ids = [...bookmarkIds];

  return (
    <div className="page">
      <header className="page-hero">
        <p className="eyebrow">
          <BookmarkIcon className="icon-sm" aria-hidden="true" /> {t("nav.saved")}
        </p>
        <h1>{t("saved.title")}</h1>
        {ids.length > 0 ? <p className="muted small">{t("saved.count", { n: ids.length })}</p> : null}
      </header>

      {bookmarksStatus === "loading" ? <Loading /> : null}
      {bookmarksStatus === "error" && bookmarksError ? (
        <ErrorState error={bookmarksError} onRetry={() => void refreshBookmarks()} />
      ) : null}
      {bookmarksStatus === "ready" && ids.length === 0 ? <EmptyState title={t("saved.empty")} /> : null}

      {ids.length > 0 ? (
        <ul className="plain-list stack">
          {ids.map((id) => (
            <SavedItem key={id} articleId={id} />
          ))}
        </ul>
      ) : null}
    </div>
  );
}
