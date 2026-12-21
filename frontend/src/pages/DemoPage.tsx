import { useState } from "react";
import { Link } from "react-router-dom";
import { ResetDemoButton } from "../components/ResetDemoButton";
import { useI18n } from "../i18n/I18nProvider";
import type { MessageKey } from "../i18n/en";
import { SCENARIO_DESCRIPTIONS, SCENARIO_IDS, type ScenarioId } from "../mocks/scenarios";
import { useStudy } from "../state/StudyProvider";

export default function DemoPage() {
  const { t } = useI18n();
  const { mock, invalidate } = useStudy();
  const [active, setActive] = useState<ScenarioId[]>(() => mock?.getScenarios() ?? []);

  if (!mock) {
    return (
      <>
        <h1>{t("demo.title")}</h1>
        <p className="notice">{t("demo.httpOnly")}</p>
        <Link className="btn" to="/">{t("notFound.home")}</Link>
      </>
    );
  }

  const toggle = (id: ScenarioId, on: boolean) => {
    const next = on ? [...active, id] : active.filter((s) => s !== id);
    mock.setScenarios(next);
    setActive(mock.getScenarios());
    invalidate();
  };

  return (
    <>
      <h1>{t("demo.title")}</h1>
      <p className="lead">{t("demo.intro")}</p>

      <section className="card" aria-labelledby="demo-walk">
        <h2 id="demo-walk">{t("demo.walkthrough")}</h2>
        <ol className="steps">
          {(["demo.step1", "demo.step2", "demo.step3", "demo.step4", "demo.step5", "demo.step6"] as MessageKey[]).map((k) => (
            <li key={k}>{t(k)}</li>
          ))}
        </ol>
      </section>

      <section className="card" aria-labelledby="demo-scen">
        <h2 id="demo-scen">{t("demo.scenarios")}</h2>
        <ul className="plain-list">
          {SCENARIO_IDS.map((id) => (
            <li key={id} className="scenario">
              <label className="check">
                <input type="checkbox" checked={active.includes(id)} onChange={(e) => toggle(id, e.target.checked)} />
                <span>
                  <code>{id}</code>
                  <br />
                  <span className="small muted" lang="en">{SCENARIO_DESCRIPTIONS[id]}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <p className="muted">{t("demo.resetNote")}</p>
        <ResetDemoButton />
      </section>
    </>
  );
}
