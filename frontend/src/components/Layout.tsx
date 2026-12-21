import { useEffect, useRef } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useI18n } from "../i18n/I18nProvider";
import { useStudy } from "../state/StudyProvider";
import type { Lang } from "../types/api";
import { ThemeToggle } from "./ThemeToggle";
import {
  BookmarkIcon,
  ChartIcon,
  LayersIcon,
  ListIcon,
  NewspaperIcon,
  RepeatIcon,
} from "./icons";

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
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          mainRef.current?.focus();
        }}
      >
        {t("app.skip")}
      </a>

      {mock ? (
        <div className="demo-ribbon" role="note">
          <span className="badge badge--demo">{t("demo.badge")}</span>
          <span>{t("demo.banner")}</span>
          <NavLink to="/demo">{t("demo.controls")}</NavLink>
        </div>
      ) : null}

      <header className="site-header">
        <div className="site-header__inner container">
          <NavLink to="/" className="brand" aria-label={t("app.name")}>
            <span className="brand__mark" aria-hidden="true">
              <NewspaperIcon />
            </span>
            <span className="brand__name" aria-hidden="true">
              {t("app.name")}
            </span>
            <span className="brand__name brand__name--short" aria-hidden="true">
              {t("app.short")}
            </span>
          </NavLink>

          <nav aria-label={t("nav.main")} className="nav">
            <NavLink to="/" end className="nav-link">
              <NewspaperIcon />
              <span>{t("nav.today")}</span>
            </NavLink>
            <NavLink to="/pyqs" className="nav-link">
              <ListIcon />
              <span>{t("nav.pyqs")}</span>
            </NavLink>
            {client.mode === "mock" ? (
              <>
                <NavLink to="/saved" className="nav-link">
                  <BookmarkIcon />
                  <span>{t("nav.saved")}</span>
                </NavLink>
                <NavLink to="/revision" className="nav-link">
                  <RepeatIcon />
                  <span>{t("nav.revision")}</span>
                  {due > 0 ? (
                    <span className="count-badge" aria-label={t("review.dueCount", { n: due })}>
                      {due}
                    </span>
                  ) : null}
                </NavLink>
                <NavLink to="/progress" className="nav-link">
                  <ChartIcon />
                  <span>{t("nav.progress")}</span>
                </NavLink>
              </>
            ) : null}
            {mock ? (
              <NavLink to="/demo" className="nav-link nav-link--optional">
                <LayersIcon />
                <span>{t("nav.demo")}</span>
              </NavLink>
            ) : null}
          </nav>

          <div className="header-tools">
            <ThemeToggle />
            <div className="lang-switch" role="group" aria-label={t("lang.label")}>
              {langs.map((l) => (
                <button
                  key={l}
                  type="button"
                  lang={l}
                  aria-pressed={lang === l}
                  onClick={() => setLang(l)}
                >
                  {t(l === "en" ? "lang.en" : "lang.hi")}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main id="main" ref={mainRef} tabIndex={-1} className="main">
        <div className="container main-inner">
          <Outlet />
        </div>
      </main>

      <footer className="site-footer">
        <div className="container site-footer__inner">
          <span className="footer-mark">
            <NewspaperIcon />
            {t("app.name")}
          </span>
          <p>{t("app.footer")}</p>
        </div>
      </footer>
    </div>
  );
}
