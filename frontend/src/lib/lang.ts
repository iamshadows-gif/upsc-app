import type { TFunction } from "../i18n/I18nProvider";
import type { MessageKey } from "../i18n/en";

export function languageName(t: TFunction, code: string): string {
  const key = `lang.name${code.charAt(0).toUpperCase()}${code.slice(1).toLowerCase()}` as MessageKey;
  return code === "en" || code === "hi" ? t(key) : code;
}

export function subjectLabel(t: TFunction, subject: string): string {
  const key = `subject.${subject}` as MessageKey;
  const label = t(key);
  // t() returns undefined-ish only if missing; unknown subjects fall back to the raw value
  return label || subject;
}
