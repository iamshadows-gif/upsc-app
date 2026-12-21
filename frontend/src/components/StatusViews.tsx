import type { ReactNode } from "react";
import type { ApiError } from "../api/errors";
import { useI18n } from "../i18n/I18nProvider";
import { errorDetail, errorText } from "../lib/errors";
import { AlertIcon, BookIcon, CheckIcon } from "./icons";

export function Loading({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="state state--loading" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>{label ?? t("common.loading")}</span>
    </div>
  );
}

/** Skeleton rows for panels that render a list (keeps layout stable while loading). */
export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="skeleton" style={{ width: i % 2 === 0 ? "100%" : "72%" }} />
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  const { t } = useI18n();
  const detail = errorDetail(error);
  return (
    <div className="state state--error" role="alert">
      <span className="cluster" style={{ gap: "0.5rem" }}>
        <AlertIcon />
        <strong>{t("error.title")}</strong>
      </span>
      <p>{errorText(t, error)}</p>
      {detail ? (
        <p className="muted small" lang="en">
          {t("error.details", { message: detail })}
        </p>
      ) : null}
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
    <div className="state state--empty">
      <span className="empty-art" aria-hidden="true">
        <BookIcon />
      </span>
      <strong>{title}</strong>
      {children ? <div>{children}</div> : null}
    </div>
  );
}

export function DoneState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="state state--done" role="status">
      <span className="empty-art" aria-hidden="true">
        <CheckIcon />
      </span>
      <h2>{title}</h2>
      {children ? <div>{children}</div> : null}
    </div>
  );
}
