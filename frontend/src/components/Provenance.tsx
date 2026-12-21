import { useI18n } from "../i18n/I18nProvider";
import { CheckIcon, SparkleIcon } from "./icons";

/**
 * The single place where "authentic past paper" and "AI generated" are
 * described. Both marks are always labelled with words, never colour alone.
 */
export function VerifiedBadge({ label }: { label?: string }) {
  const { t } = useI18n();
  return <span className="badge badge--verified">{label ?? `✓ ${t("pyq.verified")}`}</span>;
}

export function AiBadge({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <span className="badge badge--ai">
      <SparkleIcon />
      {label ?? t("provenance.ai")}
    </span>
  );
}

/** Two-column explainer: verified PYQ (green, seal) vs AI practice (violet, sparkle). */
export function ProvenanceLegend({ title = true }: { title?: boolean }) {
  const { t } = useI18n();
  return (
    <section className="stack-sm" aria-label={t("provenance.legendTitle")}>
      {title ? <h2 className="provenance-title">{t("provenance.legendTitle")}</h2> : null}
      <div className="provenance">
        <div className="provenance__item provenance__item--verified">
          <span className="provenance__mark" aria-hidden="true">
            <CheckIcon />
          </span>
          <div className="provenance__body">
            <strong>
              <VerifiedBadge />
            </strong>
            <p>{t("provenance.verifiedHelp")}</p>
          </div>
        </div>
        <div className="provenance__item provenance__item--ai">
          <span className="provenance__mark" aria-hidden="true">
            <SparkleIcon />
          </span>
          <div className="provenance__body">
            <strong>
              <AiBadge />
            </strong>
            <p>{t("provenance.aiHelp")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Inline note used at the top of every AI practice surface. */
export function AiNotice({ text }: { text?: string }) {
  const { t } = useI18n();
  return (
    <p className="notice notice--ai">
      <AiBadge /> <span>{text ?? t("practice.generated")}</span>
    </p>
  );
}
