import { VerifiedBadge } from "./Provenance";
import { LText } from "./LText";
import { SourceLink } from "./SourceLink";
import { useI18n } from "../i18n/I18nProvider";
import { languageName } from "../lib/lang";
import { displayableKey } from "../lib/pyq";
import type { PYQ } from "../types/api";

const letters = ["a", "b", "c", "d", "e", "f"];

/** Verified past question: original text and options verbatim; translation clearly separate; key only with its source. */
export function PyqCard({ pyq }: { pyq: PYQ }) {
  const { t } = useI18n();
  const key = displayableKey(pyq);
  const origLang = pyq.original_language === "hi" ? "hi" : pyq.original_language === "en" ? "en" : undefined;
  const tr = pyq.translation;

  return (
    <article className="card pyq" aria-label={`${pyq.exam} ${pyq.year}`}>
      <header>
        <ul className="meta-row">
          <li>
            <VerifiedBadge />
          </li>
          <li>
            <strong>{pyq.year}</strong>
          </li>
          <li className="badge badge--neutral" lang="en">
            {pyq.exam}
          </li>
          <li className="badge badge--neutral" lang="en">
            {pyq.paper}
          </li>
          <li className="badge badge--neutral">{t("pyq.questionNo", { n: String(pyq.question_no) })}</li>
          <li className="muted small">{t("pyq.originalLanguage", { lang: languageName(t, pyq.original_language) })}</li>
        </ul>
      </header>

      <p className="verbatim" lang={origLang}>
        {pyq.original_text}
      </p>

      {pyq.options.length > 0 ? (
        <ol className="options" aria-label={t("pyq.options")} lang={origLang}>
          {pyq.options.map((o, i) => (
            <li key={i}>
              <span className="option-letter" aria-hidden="true">
                {letters[i] ?? i + 1}
              </span>
              <span className="verbatim">{o}</span>
            </li>
          ))}
        </ol>
      ) : null}

      {tr ? (
        <div className="translation">
          <p className="small muted">{t("pyq.translation", { lang: languageName(t, tr.language) })}</p>
          <p className="verbatim" lang={tr.language === "hi" ? "hi" : "en"}>
            {tr.text}
          </p>
          {tr.options.length > 0 ? (
            <ol className="options" lang={tr.language === "hi" ? "hi" : "en"}>
              {tr.options.map((o, i) => (
                <li key={i}>
                  <span className="option-letter" aria-hidden="true">
                    {letters[i] ?? i + 1}
                  </span>
                  <span className="verbatim">{o}</span>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : null}

      <p className="key-row">
        {key ? (
          <>
            <strong>{t("pyq.officialKey", { key: key.key })}</strong>{" "}
            <span className="small muted">{t("pyq.keySource")}: </span>
            <SourceLink source={key.source} />
          </>
        ) : (
          <span className="muted">{t("pyq.keyMissing")}</span>
        )}
      </p>

      <p className="small" style={{ margin: 0 }}>
        <span className="muted">{t("pyq.matchReason")}: </span>
        <LText value={pyq.match_reason} />
      </p>
      <p className="small" style={{ margin: 0 }}>
        <span className="muted">{t("pyq.source")}: </span>
        <SourceLink source={pyq.source} />
      </p>
    </article>
  );
}
