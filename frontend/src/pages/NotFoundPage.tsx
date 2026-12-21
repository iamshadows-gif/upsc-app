import { Link } from "react-router-dom";
import { useI18n } from "../i18n/I18nProvider";
import { ArrowLeftIcon, SearchIcon } from "../components/icons";

export default function NotFoundPage() {
  const { t } = useI18n();
  return (
    <div className="page">
      <div className="state state--empty" style={{ alignItems: "center", textAlign: "center", padding: "2.5rem 1.25rem" }}>
        <span className="empty-art" aria-hidden="true">
          <SearchIcon />
        </span>
        <h1 style={{ fontSize: "var(--text-xl)", margin: 0 }}>{t("notFound.title")}</h1>
        <p className="muted">{t("notFound.help")}</p>
        <Link className="btn btn-primary" to="/">
          <ArrowLeftIcon />
          {t("notFound.home")}
        </Link>
      </div>
    </div>
  );
}
