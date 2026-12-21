import { useState } from "react";
import { useI18n } from "../i18n/I18nProvider";
import { useStudy } from "../state/StudyProvider";

export function BookmarkButton({ articleId }: { articleId: string }) {
  const { t } = useI18n();
  const { bookmarkIds, toggleBookmark, isBookmarkBusy } = useStudy();
  const [failed, setFailed] = useState(false);
  const saved = bookmarkIds.has(articleId);
  const busy = isBookmarkBusy(articleId);

  const onClick = async () => {
    setFailed(false);
    try {
      await toggleBookmark(articleId);
    } catch {
      setFailed(true);
    }
  };

  return (
    <div className="bookmark">
      <button type="button" className={saved ? "btn btn-active" : "btn"} aria-pressed={saved} disabled={busy} onClick={onClick}>
        <span aria-hidden="true">{saved ? "★" : "☆"}</span> {saved ? t("article.unsave") : t("article.save")}
      </button>
      <span role="alert" className="error-text small">
        {failed ? t("article.saveError") : ""}
      </span>
    </div>
  );
}
