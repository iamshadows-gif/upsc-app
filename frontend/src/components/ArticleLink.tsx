import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n/I18nProvider";
import { useStudy } from "../state/StudyProvider";
import type { Article } from "../types/api";
import { LText } from "./LText";

/** Link whose text is the article title (looked up through a shared cache). */
export function ArticleLink({ articleId }: { articleId: string }) {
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
    <Link to={`/article/${encodeURIComponent(articleId)}`}>
      {article ? <LText value={article.title} /> : t("progress.articleLoadFailed", { id: articleId })}
    </Link>
  );
}
