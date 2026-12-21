import { useId, useRef, useState, type DragEvent } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n/I18nProvider";
import type { MessageKey } from "../i18n/en";
import { errorText } from "../lib/errors";
import { useStudy } from "../state/StudyProvider";
import { useUploadJob } from "../state/useUploadJob";
import type { Lang } from "../types/api";

const KNOWN_STAGES = ["queued", "extracting_text", "finding_articles", "mapping_syllabus", "done"];

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function UploadPanel() {
  const { t, lang, setLang } = useI18n();
  const { client } = useStudy();
  const { state, selectFiles, removeFile, submit, resume } = useUploadJob(client, lang);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const busy = state.phase === "submitting" || state.phase === "queued" || state.phase === "processing";
  const canSubmit = !!state.file && (state.phase === "idle" || state.phase === "failed") && !(state.phase === "failed" && state.error?.retryable === false);

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    selectFiles(e.dataTransfer.files);
  };

  const stageText = (stage: string) => {
    if (stage === "extracting_pages") return lang === "hi" ? "पृष्ठ पढ़ रहे हैं" : "Reading pages";
    if (stage === "separating_articles") return lang === "hi" ? "संभावित लेख ढूँढ रहे हैं" : "Finding article candidates";
    if (stage === "articles_detected") return lang === "hi" ? "संभावित लेख तैयार हैं" : "Article candidates ready";
    return KNOWN_STAGES.includes(stage) ? t(`upload.stage.${stage}` as MessageKey) : stage;
  };

  const phaseLabel = (): string => {
    switch (state.phase) {
      case "submitting": return t("upload.status.submitting");
      case "queued": return t("upload.status.queued");
      case "processing": return t("upload.status.processing");
      case "ready": return t("upload.status.ready");
      case "failed": return t("upload.status.failed");
      case "interrupted": return t("upload.status.interrupted");
      default: return "";
    }
  };

  return (
    <section className="card" aria-labelledby="upload-h">
      <h2 id="upload-h">{t("upload.heading")}</h2>
      <p className="notice" role="note">{client.mode === "mock" ? t("upload.mockNotice") : t("upload.httpNotice")}</p>

      <fieldset className="field-group" disabled={busy}>
        <legend>{t("upload.studyLanguage")}</legend>
        <div className="radio-row">
          {(["en", "hi"] as Lang[]).map((l) => (
            <label key={l} className="radio">
              <input type="radio" name="study-language" value={l} checked={lang === l} onChange={() => setLang(l)} />
              <span lang={l}>{t(l === "en" ? "lang.en" : "lang.hi")}</span>
            </label>
          ))}
        </div>
        <p className="muted small">{t("upload.studyLanguageHelp")}</p>
      </fieldset>

      <div
        className={dragging ? "dropzone dropzone-on" : "dropzone"}
        onDragOver={(e) => { e.preventDefault(); if (!busy) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={busy ? (e) => e.preventDefault() : onDrop}
        data-testid="dropzone"
      >
        <p id={hintId}>{dragging ? t("upload.dropActive") : t("upload.drop")}</p>
        <input
          ref={inputRef}
          id="pdf-input"
          className="visually-hidden"
          type="file"
          accept="application/pdf,.pdf"
          aria-describedby={hintId}
          disabled={busy}
          onChange={(e) => {
            selectFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <label htmlFor="pdf-input" className={busy ? "btn btn-disabled" : "btn"}>
          {state.file ? t("upload.change") : t("upload.choose")}
        </label>
      </div>

      <p role="alert" className="error-text">
        {state.fileProblem ? t(`upload.problem.${state.fileProblem}` as MessageKey) : ""}
      </p>

      {state.file ? (
        <div className="file-row">
          <span>
            <span className="muted small">{t("upload.selected")}: </span>
            <strong className="filename">{state.file.name}</strong> <span className="muted small">({formatSize(state.file.size)})</span>
          </span>
          <button type="button" className="btn btn-quiet" onClick={removeFile}>
            {t("upload.remove")}
          </button>
        </div>
      ) : null}

      <div className="actions">
        <button type="button" className="btn btn-primary" disabled={!canSubmit} onClick={submit}>
          {state.phase === "failed" ? t("upload.retry") : t("upload.submit")}
        </button>
      </div>

      {state.phase !== "idle" ? (
        <div className="job" role="status" aria-live="polite" aria-label={t("upload.status")}>
          <p>
            <span className={`chip chip-${state.phase}`}>{phaseLabel()}</span>{" "}
            {state.stage ? <span className="muted">{t("upload.stage", { stage: stageText(state.stage) })}</span> : null}
          </p>
          {state.progress !== null && (state.phase === "queued" || state.phase === "processing") ? (
            <>
              <progress max={100} value={state.progress} aria-label={t("upload.progress", { n: state.progress })} />
              <span className="small"> {t("upload.progress", { n: state.progress })}</span>
            </>
          ) : null}
          {state.phase === "ready" ? (
            <p>
              {t("upload.readyMessage")}{" "}
              {state.editionId ? (
                <Link className="btn btn-primary" to={`/edition/${encodeURIComponent(state.editionId)}`}>{t("upload.openEdition")}</Link>
              ) : null}
            </p>
          ) : null}
          {state.phase === "failed" && state.error ? (
            <p className="error-text">
              {errorText(t, state.error)} <span className="muted small" lang="en">({state.error.message})</span>
            </p>
          ) : null}
          {state.phase === "interrupted" ? (
            <p>
              {state.error?.code === "poll_timeout" ? t("upload.timeout") : t("upload.lostContact")}{" "}
              <button type="button" className="btn" onClick={resume}>{t("upload.resume")}</button>
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
