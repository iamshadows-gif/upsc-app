import type { ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { BookmarkButton } from "../components/BookmarkButton";
import { LText } from "../components/LText";
import { SourceLink } from "../components/SourceLink";
import { ErrorState, Loading } from "../components/StatusViews";
import { ArrowLeftIcon, ListIcon, RepeatIcon, SparkleIcon } from "../components/icons";
import type { MessageKey } from "../i18n/en";
import { useI18n } from "../i18n/I18nProvider";
import { subjectLabel } from "../lib/lang";
import { splitPyqs } from "../lib/pyq";
import { useStudy } from "../state/StudyProvider";
import { useAsync } from "../state/useAsync";
import type { LocalizedText } from "../types/api";

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="section" aria-labelledby={id}>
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
        <li key={i}>
          <LText value={item} />
        </li>
      ))}
    </ul>
  );
}

/** Section ids and the i18n keys for their titles (shared by the body and the sidebar TOC). */
const SECTIONS = [
  { id: "s-why", key: "article.whyInNews" },
  { id: "s-facts", key: "article.facts" },
  { id: "s-concepts", key: "article.concepts" },
  { id: "s-syllabus", key: "article.syllabus" },
  { id: "s-ncert", key: "article.ncert" },
  { id: "s-prelims", key: "article.prelims" },
  { id: "s-mains", key: "article.mains" },
  { id: "s-sources", key: "article.sources" },
] as const;

export default function ArticlePage() {
  const { articleId = "" } = useParams();
  const { t } = useI18n();
  const { client, epoch } = useStudy();
  const { state, reload } = useAsync((signal) => client.getArticle(articleId, signal), [client, epoch, articleId]);

  if (state.status === "loading") return <Loading />;
  if (state.status === "error") {
    return (
      <div className="page">
        <p className="breadcrumb">
          <Link to="/">
            <ArrowLeftIcon />
            {t("edition.back")}
          </Link>
        </p>
        <ErrorState error={state.error} onRetry={reload} />
      </div>
    );
  }
  const a = state.data;
  const id = encodeURIComponent(a.id);
  const { verified } = splitPyqs(a.pyqs);

  return (
    <div className="page">
      <p className="breadcrumb">
        <Link to={`/edition/${encodeURIComponent(a.edition_id)}`}>
          <ArrowLeftIcon />
          {t("article.back")}
        </Link>
      </p>

      <header className="article-head">
        <ul className="meta-row">
          <li>
            <span className={`badge chip-rel-${a.relevance}`}>{t(`relevance.${a.relevance}` as MessageKey)}</span>
          </li>
          <li>
            <span className="badge badge--neutral">{subjectLabel(t, a.subject)}</span>
          </li>
          {a.gs_papers.map((p) => (
            <li key={p}>
              <span className="badge badge--neutral">{p}</span>
            </li>
          ))}
          <li className="muted small">
            <LText value={a.topic} />
          </li>
        </ul>
        <h1>
          <LText value={a.title} />
        </h1>
        <p className="article-dek">
          <LText value={a.reason} />
        </p>
        <div className="article-foot">
          <p className="small" style={{ margin: 0 }}>
            <SourceLink source={a.source} />
          </p>
          <BookmarkButton articleId={a.id} />
        </div>
      </header>

      <div className="split split--reader">
        <div className="split__main stack article-body">
          <Section id="s-why" title={t("article.whyInNews")}>
            <LText as="p" value={a.why_in_news} />
          </Section>
          <Section id="s-facts" title={t("article.facts")}>
            <TextList items={a.facts} />
          </Section>
          <Section id="s-concepts" title={t("article.concepts")}>
            <TextList items={a.static_concepts} />
          </Section>
          <Section id="s-syllabus" title={t("article.syllabus")}>
            <TextList items={a.syllabus} />
          </Section>
          <Section id="s-ncert" title={t("article.ncert")}>
            {a.ncert.length === 0 ? (
              <p className="muted">{t("article.empty")}</p>
            ) : (
              a.ncert.map((p, i) => (
                <figure key={i} className="passage">
                  <blockquote>
                    <LText as="p" value={p.excerpt} />
                  </blockquote>
                  <figcaption>
                    <span lang="en">
                      {t("article.ncertMeta", {
                        book: p.book,
                        class_no: p.class_no,
                        edition: p.edition,
                        chapter: p.chapter,
                      })}
                    </span>
                    <br />
                    <SourceLink source={p.source} />
                  </figcaption>
                </figure>
              ))
            )}
          </Section>
          <Section id="s-prelims" title={t("article.prelims")}>
            <TextList items={a.prelims} />
          </Section>
          <Section id="s-mains" title={t("article.mains")}>
            <TextList items={a.mains} />
          </Section>
          <Section id="s-sources" title={t("article.sources")}>
            {a.sources.length === 0 ? (
              <p className="muted">{t("article.empty")}</p>
            ) : (
              <ul className="bullets">
                {a.sources.map((s) => (
                  <li key={s.id}>
                    <SourceLink source={s} />
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>

        <aside className="split__aside">
          <nav className="card study-card" aria-labelledby="study-h">
            <h2 id="study-h">{t("article.related")}</h2>
            <div className="study-card__actions">
              <Link className="btn btn-quiet" to={`/article/${id}/pyqs`}>
                <ListIcon />
                {t("article.pyqLink", { n: verified.length })}
              </Link>
              <Link className="btn btn-ai" to={`/article/${id}/practice`}>
                <SparkleIcon />
                {t("article.practiceLink")}
              </Link>
              <Link className="btn btn-quiet" to={`/article/${id}/cards`}>
                <RepeatIcon />
                {t("article.cardsLink", { n: a.cards.length })}
              </Link>
            </div>
            <div className="toc">
              <h3>{t("article.onThisPage")}</h3>
              <ol>
                {SECTIONS.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`}>{t(s.key)}</a>
                  </li>
                ))}
              </ol>
            </div>
          </nav>
        </aside>
      </div>
    </div>
  );
}
