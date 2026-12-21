import type { ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { BookmarkButton } from "../components/BookmarkButton";
import { LText } from "../components/LText";
import { SourceLink } from "../components/SourceLink";
import { ErrorState, Loading } from "../components/StatusViews";
import { useI18n } from "../i18n/I18nProvider";
import type { MessageKey } from "../i18n/en";
import { subjectLabel } from "../lib/lang";
import { splitPyqs } from "../lib/pyq";
import { useStudy } from "../state/StudyProvider";
import { useAsync } from "../state/useAsync";
import type { LocalizedText } from "../types/api";

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="card" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

function TextList({ items }: { items: LocalizedText[] }) {
  const { t } = useI18n();
  if (items.length === 0) return <p className="muted">{t("article.empty")}</p>;
  return (
    <ul className="bullets">
      {items.map((item, i) => (
        <li key={i}><LText value={item} /></li>
      ))}
    </ul>
  );
}

export default function ArticlePage() {
  const { articleId = "" } = useParams();
  const { t } = useI18n();
  const { client, epoch } = useStudy();
  const { state, reload } = useAsync((signal) => client.getArticle(articleId, signal), [client, articleId, epoch]);

  if (state.status === "loading") return <Loading />;
  if (state.status === "error") {
    return (
      <>
        <p><Link to="/">← {t("edition.back")}</Link></p>
        <ErrorState error={state.error} onRetry={reload} />
      </>
    );
  }
  const a = state.data;
  const id = encodeURIComponent(a.id);
  const { verified } = splitPyqs(a.pyqs);

  return (
    <>
      <p><Link to={`/edition/${encodeURIComponent(a.edition_id)}`}>← {t("article.back")}</Link></p>
      <header className="article-head">
        <h1><LText value={a.title} /></h1>
        <ul className="meta-row">
          <li><span className={`chip chip-rel-${a.relevance}`}>{t(`relevance.${a.relevance}` as MessageKey)}</span></li>
          <li><span className="chip">{subjectLabel(t, a.subject)}</span></li>
          {a.gs_papers.map((p) => <li key={p}><span className="chip">{p}</span></li>)}
          <li className="muted"><LText value={a.topic} /></li>
        </ul>
        <p className="muted"><LText value={a.reason} /></p>
        <p className="small">
          <SourceLink source={a.source} />
        </p>
        <BookmarkButton articleId={a.id} />
      </header>

      <nav className="card related" aria-label={t("article.related")}>
        <h2>{t("article.related")}</h2>
        <div className="actions">
          <Link className="btn" to={`/article/${id}/pyqs`}>{t("article.pyqLink", { n: verified.length })}</Link>
          <Link className="btn btn-primary" to={`/article/${id}/practice`}>{t("article.practiceLink")}</Link>
          <Link className="btn" to={`/article/${id}/cards`}>{t("article.cardsLink", { n: a.cards.length })}</Link>
        </div>
      </nav>

      <Section id="s-why" title={t("article.whyInNews")}>
        <LText as="p" value={a.why_in_news} />
      </Section>
      <Section id="s-facts" title={t("article.facts")}><TextList items={a.facts} /></Section>
      <Section id="s-concepts" title={t("article.concepts")}><TextList items={a.static_concepts} /></Section>
      <Section id="s-syllabus" title={t("article.syllabus")}><TextList items={a.syllabus} /></Section>
      <Section id="s-ncert" title={t("article.ncert")}>
        {a.ncert.length === 0 ? (
          <p className="muted">{t("article.empty")}</p>
        ) : (
          a.ncert.map((p, i) => (
            <figure key={i} className="passage">
              <blockquote><LText as="p" value={p.excerpt} /></blockquote>
              <figcaption className="small">
                <span lang="en">{t("article.ncertMeta", { book: p.book, class_no: p.class_no, edition: p.edition, chapter: p.chapter })}</span>
                <br />
                <SourceLink source={p.source} />
              </figcaption>
            </figure>
          ))
        )}
      </Section>
      <Section id="s-prelims" title={t("article.prelims")}><TextList items={a.prelims} /></Section>
      <Section id="s-mains" title={t("article.mains")}><TextList items={a.mains} /></Section>
      <Section id="s-sources" title={t("article.sources")}>
        {a.sources.length === 0 ? (
          <p className="muted">{t("article.empty")}</p>
        ) : (
          <ul className="bullets">
            {a.sources.map((s) => <li key={s.id}><SourceLink source={s} /></li>)}
          </ul>
        )}
      </Section>
    </>
  );
}
