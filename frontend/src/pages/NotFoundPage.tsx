import { Link } from "react-router-dom";
import { useI18n } from "../i18n/I18nProvider";

export default function NotFoundPage() {
  const { t } = useI18n();
  return (
    <>
      <h1>{t("notFound.title")}</h1>
      <Link className="btn btn-primary" to="/">{t("notFound.home")}</Link>
    </>
  );
}
