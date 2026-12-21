import { useId, useState } from "react";
import { useI18n } from "../i18n/I18nProvider";
import { countWords, formatNumber } from "../lib/format";
import { loadDraft, saveDraft } from "../state/storage";
import type { MainsPrompt } from "../types/api";
import { AiBadge } from "./Provenance";
import { LText } from "./LText";

function MainsCard({ prompt, n }: { prompt: MainsPrompt; n: number }) {
  const { t, lang } = useI18n();
  const initial = loadDraft(prompt.id);
  const [value, setValue] = useState(initial?.text ?? "");
  const [savedText, setSavedText] = useState<string | null>(initial ? initial.text : null);
  const [savedAt, setSavedAt] = useState<string | null>(initial?.saved_at ?? null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const areaId = useId();
  const pointsId = useId();

  const words = countWords(value);
  const over = words - prompt.word_limit;
  const dirty = savedText === null ? value !== "" : value !== savedText;

  const save = () => {
    const d = saveDraft(prompt.id, value);
    if (!d) {
      setFailed(true);
      return;
    }
    setFailed(false);
    setSavedText(value);
    setSavedAt(d.saved_at);
  };

  const time = savedAt
    ? new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", { timeStyle: "short", dateStyle: "short" }).format(
        new Date(savedAt),
      )
    : "";

  return (
    <div className="card question mains-card">
      <div className="question__meta">
        <span className="cluster">
          <AiBadge />
          <span>{t("mains.prompt", { n })}</span>
        </span>
        <span className="badge badge--neutral">{t("mains.limit", { n: formatNumber(prompt.word_limit, lang) })}</span>
      </div>

      <LText as="p" className="question__stem" value={prompt.prompt} />

      <label htmlFor={areaId} className="field-label">
        {t("mains.draftLabel")}
      </label>
      <textarea
        id={areaId}
        rows={8}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-describedby={`${areaId}-meta`}
        placeholder={t("mains.placeholder")}
      />
      <p id={`${areaId}-meta`} className="word-count" aria-live="polite">
        <span className={over > 0 ? "error-text" : ""}>{t("mains.words", { n: words })}</span>
        {over > 0 ? <span className="error-text"> · {t("mains.over", { n: over })}</span> : null}
        {" · "}
        <span className="muted">{failed ? t("mains.saveFailed") : dirty ? t("mains.unsaved") : savedAt ? t("mains.saved", { time }) : t("mains.notSaved")}</span>
      </p>

      <div className="actions">
        <button type="button" className="btn btn-primary" onClick={save} disabled={!dirty}>
          {t("mains.save")}
        </button>
        <button type="button" className="btn btn-quiet" aria-expanded={open} aria-controls={pointsId} onClick={() => setOpen(!open)}>
          {open ? t("mains.hide") : t("mains.reveal")}
        </button>
      </div>

      <div id={pointsId} hidden={!open}>
        {open ? (
          <>
            <h4>{t("mains.points")}</h4>
            <ul className="bullets">
              {prompt.discussion_points.map((p, i) => (
                <li key={i}>
                  <LText value={p} />
                </li>
              ))}
            </ul>
            <p className="notice">{t("mains.noGrading")}</p>
          </>
        ) : null}
      </div>
    </div>
  );
}

export function MainsPractice({ prompts }: { prompts: MainsPrompt[] }) {
  const { t } = useI18n();
  if (prompts.length === 0) return <p className="muted">{t("practice.noMains")}</p>;
  return (
    <div className="stack">
      {prompts.map((p, i) => (
        <MainsCard key={p.id} prompt={p} n={i + 1} />
      ))}
    </div>
  );
}
