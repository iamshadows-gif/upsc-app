import { useId, useRef, useState, type DragEvent } from "react";
import { Link } from "react-router-dom";
import type { MessageKey } from "../i18n/en";
import { useI18n } from "../i18n/I18nProvider";
import { errorText } from "../lib/errors";
import { useStudy } from "../state/StudyProvider";
import { useUploadJob } from "../state/useUploadJob";
import type { Lang } from "../types/api";
import { CloseIcon, FileIcon, UploadIcon } from "./icons";

const KNOWN_STAGES = ["queued", "extracting_text", "finding_articles", "mapping_syllabus", "done"];

/** 4-step progress: read pages → find articles → link syllabus → ready. */
const STEP_COUNT = 4;

function stageStep(stage: string | null): number {
  switch (stage) {
    case "queued":
      return 0;
    case "extracting_pages":
    case "extracting_text":
      return 1;
    case "ocr_pages":
    case "separating_articles":
    case "finding_articles":
      return 2;
    case "articles_detected":
    case "mapping_syllabus":
      return 3;
    case "done":
      return STEP_COUNT;
    default:
      return 0;
  }
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** The panel renders either as a standalone card or as a dashboard tile. */
export function UploadPanel({ className = "card upload upload-card" }: { className?: string }) {
  const { t, lang, setLang } = useI18n();
  const { client } = useStudy();
  const { state, selectFiles, removeFile, submit, resume } = useUploadJob(client, lang);
  const [dragging, setDragging] = useState(false);
  const [englishPdf, setEnglishPdf] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const busy = state.phase === "submitting" || state.phase === "queued" || state.phase === "processing";
  const canSubmit =
    !!state.file &&
    (state.phase === "idle" || state.phase === "failed") &&
    !(state.phase === "failed" && state.error?.retryable === false);

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    selectFiles(e.dataTransfer.files);
  };

  const stageText = (stage: string) => {
    if (stage === "extracting_pages") return lang === "hi" ? "पृष्ठ पढ़ रहे हैं" : "Reading pages";
    if (stage === "ocr_pages") return lang === "hi" ? "OCR से पृष्ठ पढ़ रहे हैं" : "Reading pages with OCR";
    if (stage === "separating_articles") return lang === "hi" ? "संभावित लेख ढूँढ रहे हैं" : "Finding article candidates";
    if (stage === "articles_detected") return lang === "hi" ? "संभावित लेख तैयार हैं" : "Article candidates ready";
    return KNOWN_STAGES.includes(stage) ? t(`upload.stage.${stage}` as MessageKey) : stage;
  };

  const phaseLabel = (): string => {
    switch (state.phase) {
      case "submitting":
        return t("upload.status.submitting");
      case "queued":
        return t("upload.status.queued");
      case "processing":
        return t("upload.status.processing");
      case "ready":
        return t("upload.status.ready");
      case "failed":
        return t("upload.status.failed");
      case "interrupted":
        return t("upload.status.interrupted");
      default:
        return "";
    }
  };

  const steps: MessageKey[] = [
    "upload.step.extract",
    "upload.step.articles",
    "upload.step.syllabus",
    "upload.step.ready",
  ];
  const currentStep = state.phase === "ready" ? STEP_COUNT : stageStep(state.stage);

  return (
    <section className={className} aria-labelledby="upload-h" aria-busy={busy}>
      <div className="upload__head">
        <span className="upload__icon" aria-hidden="true">
          <UploadIcon />
        </span>
        <div>
          <h2 id="upload-h">{t("upload.heading")}</h2>
          <p>{t("upload.fileHint")}</p>
        </div>
      </div>

      <p className={client.mode === "mock" ? "notice notice--warn" : "notice"} role="note">
        {client.mode === "mock" ? t("upload.mockNotice") : t("upload.httpNotice")}
      </p>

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
        <p className="muted tiny" style={{ marginTop: "0.25rem" }}>
          {t("upload.studyLanguageHelp")}
        </p>
      </fieldset>

      <div
        className={dragging ? "dropzone dropzone--active" : "dropzone"}
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={busy ? (e) => e.preventDefault() : onDrop}
        data-testid="dropzone"
      >
        <span className="dropzone__icon" aria-hidden="true">
          {state.file ? <FileIcon /> : <UploadIcon />}
        </span>
        <p id={hintId} className="dropzone__hint">
          {dragging ? t("upload.dropActive") : t("upload.drop")}
        </p>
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

      <p role="alert" className="error-text" style={{ margin: 0, minHeight: "1.25rem" }}>
        {state.fileProblem ? t(`upload.problem.${state.fileProblem}` as MessageKey) : ""}
      </p>

      {state.file ? (
        <div className="file-chip">
          <span className="file-chip__icon" aria-hidden="true">
            <FileIcon />
          </span>
          <span className="file-chip__body">
            <span className="muted tiny">{t("upload.selected")}</span>
            <strong className="filename">{state.file.name}</strong>
            <span className="muted tiny">{formatSize(state.file.size)}</span>
          </span>
          <button type="button" className="btn btn-quiet btn-sm" onClick={removeFile}>
            <CloseIcon />
            {t("upload.remove")}
          </button>
        </div>
      ) : null}

      <label><input type="checkbox" checked={englishPdf} onChange={(e) => setEnglishPdf(e.target.checked)} disabled={busy} /> English PDF: use Docling OCR for unreadable pages</label>
      <div className="actions actions--stretch">
        <button type="button" className="btn btn-primary btn-lg" disabled={!canSubmit} onClick={() => submit(englishPdf)}>
          <UploadIcon />
          {state.phase === "failed" ? t("upload.retry") : t("upload.submit")}
        </button>
      </div>

      {state.phase !== "idle" ? (
        <div className="job" role="status" aria-live="polite" aria-label={t("upload.status")}>
          <div className="job__head">
            <span className={`chip chip-${state.phase}`}>{phaseLabel()}</span>
            {state.stage ? (
              <span className="job__stage">{t("upload.stage", { stage: stageText(state.stage) })}</span>
            ) : null}
          </div>

          <ol className="stepper">
            {steps.map((key, index) => {
              const done = currentStep > index || state.phase === "ready";
              const active = currentStep === index && state.phase !== "ready";
              return (
                <li key={key} data-state={done ? "done" : active ? "active" : "todo"} aria-current={active ? "step" : undefined}>
                  <span>{client.mode !== "mock" && index === 2 ? (lang === "hi" ? "OCR और तैयारी" : "OCR and finishing") : t(key)}</span>
                </li>
              );
            })}
          </ol>

          {state.progress !== null && (state.phase === "queued" || state.phase === "processing") ? (
            <div className="stack-sm">
              <progress max={100} value={state.progress} aria-label={t("upload.progress", { n: state.progress })} />
              <span className="small muted">{t("upload.progress", { n: state.progress })}</span>
            </div>
          ) : null}

          {state.ocr && state.stage === "ocr_pages" ? <p className="small" aria-live="polite">{lang === "hi" ? "OCR पृष्ठ पूरे" : "OCR pages completed"}: {state.ocr.completed} / {state.ocr.total}</p> : null}
          {state.ocr && state.ocr.failed_pages.length > 0 ? <p className="notice notice--warn" role="alert">{lang === "hi" ? "इन पृष्ठों पर OCR विफल रहा या कोई लेख नहीं मिला" : "OCR failed or found no article text on pages"}: {state.ocr.failed_pages.join(", ")}. {lang === "hi" ? "मूल PDF जाँचें।" : "Check the original PDF."}</p> : null}
          {state.phase === "ready" ? (
            <div className="stack-sm">
              <p className="ok-text" style={{ margin: 0 }}>
                <strong>{t("upload.readyMessage")}</strong>
              </p>
              {state.editionId ? (
                <Link className="btn btn-primary" to={`/edition/${encodeURIComponent(state.editionId)}`}>
                  {t("upload.openEdition")}
                </Link>
              ) : null}
            </div>
          ) : null}

          {state.phase === "failed" && state.error ? (
            <p className="error-text" style={{ margin: 0 }}>
              {errorText(t, state.error)}{" "}
              <span className="muted small" lang="en">
                ({state.error.message})
              </span>
            </p>
          ) : null}

          {state.phase === "interrupted" ? (
            <div className="cluster">
              <span className="small">
                {state.error?.code === "poll_timeout" ? t("upload.timeout") : t("upload.lostContact")}
              </span>
              <button type="button" className="btn btn-sm" onClick={resume}>
                {t("upload.resume")}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
