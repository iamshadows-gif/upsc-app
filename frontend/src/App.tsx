import { useMemo, type ReactNode } from "react";
import { HashRouter } from "react-router-dom";
import { createClientFromEnv, type ClientBundle } from "./api/createClient";
import { AppRoutes } from "./AppRoutes";
import { I18nProvider } from "./i18n/I18nProvider";
import { StudyProvider } from "./state/StudyProvider";
import { ThemeProvider } from "./state/ThemeProvider";
import "./styles.css";

/** Providers shared by the app and by tests (which supply their own client and router). */
export function AppProviders({ bundle, children }: { bundle: ClientBundle; children: ReactNode }) {
  return (
    <ThemeProvider>
      <I18nProvider>
        <StudyProvider client={bundle.client} mock={bundle.mock}>
          {children}
        </StudyProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

export default function App() {
  const bundle = useMemo(() => createClientFromEnv(), []);
  // HashRouter: works from any static host or file location with no server-side fallback.
  return (
    <HashRouter>
      <AppProviders bundle={bundle}>
        <AppRoutes />
      </AppProviders>
    </HashRouter>
  );
}
