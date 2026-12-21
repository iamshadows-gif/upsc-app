import { useEffect, useRef } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useI18n } from "../i18n/I18nProvider";
import { useStudy } from "../state/StudyProvider";
import type { Lang } from "../types/api";

export function Layout() {
  const { t, lang, setLang } = useI18n();
  const { mock, progress, client } = useStudy();
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const first = useRef(true);

  // Move focus to the main region after navigation so keyboard and screen-reader users start at the content.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: false });
  }, [location.pathname]);

  const due = progress?.due_count ?? 0;
  const langs: Lang[] = ["en", "hi"];

  return (
    <div className="app">
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); mainRef.current?.focus(); }}>
        {t("app.skip")}
      </a>
      {mock ? (
        <div className="demo-banner" role="note">
          <span className="chip chip-demo">{t("demo.badge")}</span>
          <span>{t("demo.banner")}</span>
          <NavLink to="/demo">{t("demo.controls")}</NavLink>
        </div>
      ) : null}
      <header className="site-header">
        <NavLink to="/" className="brand">
          {t("app.name")}
        </NavLink>
        <nav aria-label={t("nav.main")} className="nav">
          <NavLink to="/" end>{t("nav.today")}</NavLink>
          <NavLink to="/pyqs">{t("nav.pyqs")}</NavLink>
          {client.mode === "mock" && <>
          <NavLink to="/saved">{t("nav.saved")}</NavLink>
          <NavLink to="/revision">
            {t("nav.revision")}
            {due > 0 ? <span className="count-badge" aria-label={t("review.dueCount", { n: due })}>{due}</span> : null}
          </NavLink>
          <NavLink to="/progress">{t("nav.progress")}</NavLink>
          </>}
          {mock ? <NavLink to="/demo">{t("nav.demo")}</NavLink> : null}
        </nav>
        <div className="lang-switch" role="group" aria-label={t("lang.label")}>
          {langs.map((l) => (
            <button
              key={l}
              type="button"
              lang={l}
              className={lang === l ? "seg seg-on" : "seg"}
              aria-pressed={lang === l}
              onClick={() => setLang(l)}
            >
              {t(l === "en" ? "lang.en" : "lang.hi")}
            </button>
          ))}
        </div>
      </header>
      <main id="main" ref={mainRef} tabIndex={-1} className="main">
        <Outlet />
      </main>
      <footer className="site-footer">{t("app.footer")}</footer>
    </div>
  );
}
