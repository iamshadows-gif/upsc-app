import { useEffect, useRef, useState } from "react";
import { isAbortError, toApiError, type ApiError } from "../api/errors";
import { useI18n } from "../i18n/I18nProvider";
import { newId } from "../lib/format";
import { useStudy } from "../state/StudyProvider";
import type { AttemptResult, McqQuestion } from "../types/api";
import { AiBadge } from "./Provenance";
import { LText } from "./LText";
import { SourceLink } from "./SourceLink";
import { ErrorState } from "./StatusViews";

const letters = ["A", "B", "C", "D", "E", "F"];

export function McqPractice({ mcqs }: { mcqs: McqQuestion[] }) {
  const { t, text } = useI18n();
  const { client, refreshProgress } = useStudy();
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [results, setResults] = useState<Record<string, AttemptResult>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const attemptIds = useRef<Record<string, string>>({});
  const lock = useRef(false);
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => () => ctrl.current?.abort(), []);

  if (mcqs.length === 0) return <p className="muted">{t("practice.noMcq")}</p>;

  const q = mcqs[index];
  const result = results[q.id];
  const chosen = selected[q.id];
  const answeredCount = Object.keys(results).length;
  const correctCount = Object.values(results).filter((r) => r.correct).length;
  const isLast = index === mcqs.length - 1;

  const submit = async () => {
    if (lock.current || result || chosen === undefined) return; // no double submissions
    lock.current = true;
    setSubmitting(true);
    setError(null);
    // The same attempt_id is reused when the student retries after a failure.
    const attempt_id = (attemptIds.current[q.id] ??= newId("att"));
    const controller = new AbortController();
    ctrl.current = controller;
    try {
      const r = await client.submitAttempt({ attempt_id, question_id: q.id, selected_index: chosen }, controller.signal);
      setResults((prev) => ({ ...prev, [q.id]: r }));
      void refreshProgress();
    } catch (e) {
      if (!isAbortError(e)) setError(toApiError(e));
    } finally {
      lock.current = false;
      setSubmitting(false);
    }
  };

  const restart = () => {
    attemptIds.current = {};
    setSelected({});
    setResults({});
    setError(null);
    setIndex(0);
    setShowSummary(false);
  };

  if (showSummary) {
    return (
      <div className="card" role="region" aria-label={t("practice.summary")}>
        <div className="card-head">
          <div className="card-head__text">
            <h3>{t("practice.summary")}</h3>
            <p className="score">{t("practice.score", { correct: correctCount, total: mcqs.length })}</p>
          </div>
          <AiBadge />
        </div>
        <ul className="bullets">
          {mcqs.map((m, i) => (
            <li key={m.id}>
              {i + 1}. <LText value={m.stem} /> —{" "}
              <strong className={results[m.id]?.correct ? "ok-text" : "bad"}>
                {results[m.id]?.correct ? t("practice.correct") : t("practice.incorrect")}
              </strong>
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn-primary" onClick={restart}>
          {t("practice.again")}
        </button>
      </div>
    );
  }

  return (
    <div className="card question">
      <div className="question__meta">
        <span className="cluster">
          <AiBadge />
          <span>{t("practice.question", { n: index + 1, total: mcqs.length })}</span>
        </span>
        <span className="badge badge--neutral">
          {answeredCount}/{mcqs.length}
        </span>
      </div>

      <div className="progress-track" aria-hidden="true">
        <div className="progress-track__fill" style={{ width: `${((index + (result ? 1 : 0)) / mcqs.length) * 100}%` }} />
      </div>

      <fieldset disabled={submitting || !!result} className="mcq">
        <legend className="question__stem">
          <LText value={q.stem} />
        </legend>
        <p className="muted small">{t("practice.choose")}</p>
        <div className="mcq-options">
          {q.options.map((opt, i) => {
            const isCorrect = result && result.correct_index === i;
            const isChosen = chosen === i;
            const className = [
              "option",
              isChosen ? "option--chosen" : "",
              isCorrect ? "option--correct" : "",
              result && isChosen && !isCorrect ? "option--wrong" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <label key={i} className={className}>
                <input
                  type="radio"
                  name={`mcq-${q.id}`}
                  checked={isChosen}
                  onChange={() => setSelected((s) => ({ ...s, [q.id]: i }))}
                />
                <span className="option-letter" aria-hidden="true">
                  {letters[i]}
                </span>
                <span className="option__text">
                  <LText value={opt} />
                </span>
                {result && isCorrect ? <span className="chip chip-ok">✓ {t("practice.correct")}</span> : null}
                {result && isChosen && !isCorrect ? <span className="chip chip-bad">{t("practice.incorrect")}</span> : null}
              </label>
            );
          })}
        </div>
      </fieldset>

      {error ? (
        <div role="alert" className="state state--error">
          <p>{t("practice.submitError")}</p>
          <ErrorState error={error} />
        </div>
      ) : null}

      {!result ? (
        <div className="actions actions--stretch">
          <button type="button" className="btn btn-primary" disabled={chosen === undefined || submitting} onClick={submit}>
            {submitting ? t("practice.submitting") : error ? t("common.retry") : t("practice.submit")}
          </button>
        </div>
      ) : (
        <div className="feedback" role="status" aria-live="polite">
          <h3 className={result.correct ? "ok-text" : "bad"}>
            {result.correct ? t("practice.correct") : t("practice.incorrect")}
          </h3>
          <p>
            {t("practice.correctAnswer", {
              option: `${letters[result.correct_index] ?? result.correct_index + 1}. ${text(q.options[result.correct_index])}`,
            })}
          </p>
          <h4>{t("practice.explanation")}</h4>
          <LText as="p" value={result.explanation} />
          {result.sources.length > 0 ? (
            <>
              <h4>{t("practice.evidence")}</h4>
              <ul className="bullets">
                {result.sources.map((s) => (
                  <li key={s.id}>
                    <SourceLink source={s} />
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {isLast ? (
            <button type="button" className="btn btn-primary" onClick={() => setShowSummary(true)} disabled={answeredCount === 0}>
              {t("practice.finish")}
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => setIndex(index + 1)}>
              {t("practice.next")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
