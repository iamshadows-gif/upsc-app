import type { ElementType } from "react";
import { pickText, useI18n } from "../i18n/I18nProvider";
import type { LocalizedText } from "../types/api";

interface Props {
  value: LocalizedText | null | undefined;
  as?: ElementType;
  className?: string;
  id?: string;
}

/**
 * Renders localized text in the study language. If that language is absent, shows the other one,
 * sets the right lang attribute, and adds a visible label so the switch is never silent.
 */
export function LText({ value, as, className, id }: Props) {
  const { lang, t } = useI18n();
  const Tag: ElementType = as ?? "span";
  const picked = pickText(value, lang);
  if (picked.missing) {
    return (
      <Tag className={className} id={id}>
        <span className="muted">{t("common.missingText")}</span>
      </Tag>
    );
  }
  return (
    <Tag className={className} id={id} lang={picked.lang}>
      {picked.text}
      {picked.fallback ? (
        <span className="chip chip-fallback" lang={lang} data-testid="fallback-label">
          {picked.lang === "en" ? t("lang.fallbackEn") : t("lang.fallbackHi")}
        </span>
      ) : null}
    </Tag>
  );
}
