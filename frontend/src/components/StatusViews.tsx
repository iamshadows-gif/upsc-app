import type { ReactNode } from "react";
import type { ApiError } from "../api/errors";
import { useI18n } from "../i18n/I18nProvider";
import { errorDetail, errorText } from "../lib/errors";

export function Loading({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="state state-loading" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>{label ?? t("common.loading")}</span>
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  const { t } = useI18n();
  const detail = errorDetail(error);
  return (
    <div className="state state-error" role="alert">
      <strong>{t("error.title")}</strong>
      <p>{errorText(t, error)}</p>
      {detail ? <p className="muted small" lang="en">{t("error.details", { message: detail })}</p> : null}
      {onRetry && error.retryable !== false ? (
        <button type="button" className="btn" onClick={onRetry}>
          {t("common.retry")}
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="state state-empty">
      <strong>{title}</strong>
      {children ? <div>{children}</div> : null}
    </div>
  );
}
