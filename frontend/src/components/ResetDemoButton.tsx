import { useState } from "react";
import { useI18n } from "../i18n/I18nProvider";
import { useStudy } from "../state/StudyProvider";

/** Mock mode only. Clears mock attempts, bookmarks, reviews and scenarios. */
export function ResetDemoButton() {
  const { t } = useI18n();
  const { mock, invalidate } = useStudy();
  const [done, setDone] = useState(false);
  if (!mock) return null;
  return (
    <span className="reset-demo">
      <button
        type="button"
        className="btn"
        onClick={() => {
          mock.resetDemo();
          invalidate();
          setDone(true);
        }}
      >
        {t("demo.reset")}
      </button>
      <span role="status" className="small muted">{done ? ` ${t("demo.resetDone")}` : ""}</span>
    </span>
  );
}
