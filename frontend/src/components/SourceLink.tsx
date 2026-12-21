import type { Source } from "../types/api";
import { useI18n } from "../i18n/I18nProvider";
import { citationHref, isSafeUrl } from "../lib/pyq";

/** Citation: a real link when a URL exists (jumping to the cited PDF page), otherwise plain metadata text. */
export function SourceLink({ source }: { source: Source }) {
  const { t } = useI18n();
  const href = citationHref(source);
  const linked = href !== null && isSafeUrl(href);
  const label = (
    <>
      <span className="source-title" lang="en">{source.title}</span>{" "}
      <span className="source-page">{t("source.page", { n: source.page })}</span>
    </>
  );
  return (
    <span className="source">
      {linked ? (
        <a href={href} target="_blank" rel="noopener noreferrer" aria-label={t("source.open", { title: source.title, n: source.page })}>
          {label}
        </a>
      ) : (
        <>
          <span>{label}</span>
          <span className="muted small"> · {t("source.noLink")}</span>
        </>
      )}
      {source.kind === "illustrative" ? <span className="chip chip-demo">{t("source.illustrative")}</span> : null}
    </span>
  );
}
