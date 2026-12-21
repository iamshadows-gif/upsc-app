import type { ApiError } from "../api/errors";
import type { TFunction } from "../i18n/I18nProvider";

/** Translated, user-facing sentence for any ApiError. Server-supplied text is only ever shown as secondary detail. */
export function errorText(t: TFunction, err: ApiError): string {
  if (err.code === "network_error") return t("error.network");
  if (err.code === "payload_too_large" || err.status === 413) return t("error.tooLarge");
  if (err.code === "validation_error" || err.code === "invalid_file" || err.status === 422) return t("error.validation");
  if (err.code === "not_found" || err.status === 404) return t("error.notFound");
  if (err.code === "invalid_response") return t("error.invalidResponse");
  if (err.status >= 500) return t("error.server");
  return t("error.generic");
}

export function errorDetail(err: ApiError): string | null {
  if (err.code === "network_error" || err.code === "invalid_response") return null;
  return err.message || null;
}
