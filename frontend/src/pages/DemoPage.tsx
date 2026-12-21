import { useState } from "react";
import { Link } from "react-router-dom";
import { ResetDemoButton } from "../components/ResetDemoButton";
import { useI18n } from "../i18n/I18nProvider";
import type { MessageKey } from "../i18n/en";
import { SCENARIO_DESCRIPTIONS, SCENARIO_IDS, type ScenarioId } from "../mocks/scenarios";
import { useStudy } from "../state/StudyProvider";
import { ArrowLeftIcon, LayersIcon } from "../components/icons";

export default function DemoPage() {
  const { t } = useI18n();
  const { mock, invalidate } = useStudy();
  const [active, setActive] = useState<ScenarioId[]>(() => mock?.getScenarios() ?? []);

  if (!mock) {
    return (
      <div className="page">
        <header className="page-hero">
          <h1>{t("demo.title")}</h1>
        </header>
        <p className="notice">{t("demo.httpOnly")}</p>
        <p>
          <Link className="btn" to="/">
            <ArrowLeftIcon />
            {t("notFound.home")}
          </Link>
        </p>
      </div>
    );
  }

  const toggle = (id: ScenarioId, on: boolean) => {
    const next = on ? [...active, id] : active.filter((s) => s !== id);
    mock.setScenarios(next);
    setActive(mock.getScenarios());
    invalidate();
  };

  return (
    <div className="page">
      <header className="page-hero">
        <p className="eyebrow">
          <span className="badge badge--demo">{t("demo.badge")}</span>
        </p>
        <h1>{t("demo.title")}</h1>
        <p className="lead">{t("demo.intro")}</p>
      </header>

      <div className="split split--aside">
        <div className="split__main stack">
          <section className="card" aria-labelledby="demo-scen">
            <div className="card-head">
              <div className="card-head__text">
                <h2 id="demo-scen">
                  <LayersIcon className="icon-sm" aria-hidden="true" /> {t("demo.scenarios")}
                </h2>
                <p>{t("demo.scenariosHelp")}</p>
              </div>
            </div>

            <ul className="plain-list">
              {SCENARIO_IDS.map((id) => (
                <li key={id} className="scenario">
                  <label className="check">
                    <input type="checkbox" checked={active.includes(id)} onChange={(e) => toggle(id, e.target.checked)} />
                    <span>
                      <code>{id}</code>
                      <span className="small muted" lang="en" style={{ display: "block" }}>
                        {SCENARIO_DESCRIPTIONS[id]}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="split__aside">
          <section className="card" aria-labelledby="demo-walk">
            <h2 id="demo-walk">{t("demo.walkthrough")}</h2>
            <ol className="steps">
              {(["demo.step1", "demo.step2", "demo.step3", "demo.step4", "demo.step5", "demo.step6"] as MessageKey[]).map((k) => (
                <li key={k}>{t(k)}</li>
              ))}
            </ol>
          </section>

          <section className="card">
            <h2>{t("demo.reset")}</h2>
            <p className="muted small">{t("demo.resetNote")}</p>
            <ResetDemoButton />
          </section>
        </aside>
      </div>
    </div>
  );
}
