import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { isAbortError, toApiError, type ApiError } from "../api/errors";
import { useI18n } from "../i18n/I18nProvider";
import type { MessageKey } from "../i18n/en";
import { formatTimestampDate, newId } from "../lib/format";
import { useStudy } from "../state/StudyProvider";
import type { Card, Rating } from "../types/api";
import { LText } from "./LText";
import { DoneState, EmptyState } from "./StatusViews";
import { ClockIcon } from "./icons";

const RATINGS: Rating[] = ["again", "hard", "good", "easy"];

interface Props {
  cards: Card[];
  emptyTitle: string;
  emptyHelp?: string;
  doneTitle: string;
  doneHelp: string;
}

/** Spaced-repetition flow: reveal the answer first, then rate; shows the server-returned next date. */
export function ReviewSession({ cards, emptyTitle, emptyHelp, doneTitle, doneHelp }: Props) {
  const { t, lang } = useI18n();
  const { client, refreshProgress } = useStudy();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nextDue, setNextDue] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const reviewIds = useRef<Record<string, string>>({});
  const lock = useRef(false);
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => () => ctrl.current?.abort(), []);

  if (cards.length === 0) {
    return (
      <EmptyState title={emptyTitle}>
        {emptyHelp ? <p className="muted">{emptyHelp}</p> : null}
        <Link className="btn" to="/progress">
          {t("review.viewProgress")}
        </Link>
      </EmptyState>
    );
  }

  if (index >= cards.length) {
    return (
      <DoneState title={`✓ ${doneTitle}`}>
        <p>{doneHelp}</p>
        <Link className="btn btn-primary" to="/progress">
          {t("review.viewProgress")}
        </Link>
      </DoneState>
    );
  }

  const card = cards[index];
  const rated = nextDue !== null;

  const rate = async (rating: Rating) => {
    if (lock.current || !revealed || rated) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    const review_id = (reviewIds.current[card.id] ??= newId("rev"));
    const controller = new AbortController();
    ctrl.current = controller;
    try {
      const out = await client.submitReview({ review_id, card_id: card.id, rating }, controller.signal);
      setNextDue(out.next_due_at);
      void refreshProgress();
    } catch (e) {
      if (!isAbortError(e)) setError(toApiError(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const advance = () => {
    setIndex(index + 1);
    setRevealed(false);
    setNextDue(null);
    setError(null);
  };

  return (
    <div className="card flashcard">
      <div className="question__meta">
        <span>
          <ClockIcon className="icon-sm" aria-hidden="true" /> {t("review.cardOf", { n: index + 1, total: cards.length })}
        </span>
        <span className="badge badge--neutral">
          {Math.round((index / cards.length) * 100)}%
        </span>
      </div>

      <div className="progress-track" aria-hidden="true">
        <div className="progress-track__fill" style={{ width: `${(index / cards.length) * 100}%` }} />
      </div>

      <h2 className="flashcard__front">
        <span className="visually-hidden">{t("review.front")}: </span>
        <LText value={card.front} />
      </h2>

      {revealed ? (
        <div className="flashcard__back" aria-live="polite">
          <p className="small muted">{t("review.back")}</p>
          <LText as="p" className="answer" value={card.back} />
        </div>
      ) : (
        <div className="actions">
          <button type="button" className="btn btn-primary" onClick={() => setRevealed(true)}>
            {t("review.reveal")}
          </button>
        </div>
      )}

      <div role="group" aria-label={t("review.rate")} className="rating-row">
        {RATINGS.map((r) => (
          <button key={r} type="button" className="btn" disabled={!revealed || busy || rated} onClick={() => rate(r)}>
            {t(`review.${r}` as MessageKey)}
          </button>
        ))}
      </div>

      {busy ? (
        <p className="small muted" role="status" style={{ margin: 0 }}>
          {t("review.saving")}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="error-text" style={{ margin: 0 }}>
          {t("review.rateError")}
        </p>
      ) : null}

      {rated ? (
        <div role="status" className="feedback">
          <p>
            <strong>{t("review.next", { date: formatTimestampDate(nextDue, lang) })}</strong>
          </p>
          <div className="actions">
            <button type="button" className="btn btn-primary" onClick={advance}>
              {index + 1 < cards.length ? t("review.nextCard") : t("review.finish")}
            </button>
            <Link className="btn btn-quiet" to={`/article/${encodeURIComponent(card.article_id)}`}>
              {t("review.fromArticle")}
            </Link>
          </div>
        </div>
      ) : (
        <p className="small" style={{ margin: 0 }}>
          <Link to={`/article/${encodeURIComponent(card.article_id)}`}>{t("review.fromArticle")}</Link>
        </p>
      )}
    </div>
  );
}
