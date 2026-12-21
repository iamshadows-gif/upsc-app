import type { MessageKey } from "../i18n/en";
import { useI18n } from "../i18n/I18nProvider";
import { useTheme } from "../state/ThemeProvider";
import type { ThemeMode } from "../state/storage";
import { MonitorIcon, MoonIcon, SunIcon } from "./icons";

const OPTIONS: { mode: ThemeMode; Icon: typeof SunIcon; labelKey: MessageKey }[] = [
  { mode: "light", Icon: SunIcon, labelKey: "theme.light" },
  { mode: "dark", Icon: MoonIcon, labelKey: "theme.dark" },
  { mode: "system", Icon: MonitorIcon, labelKey: "theme.system" },
];

/** Light / dark / follow-system switch. Written to localStorage and applied to <html>. */
export function ThemeToggle() {
  const { t } = useI18n();
  const { mode, setMode } = useTheme();
  return (
    <div className="theme-switch" role="group" aria-label={t("theme.label")}>
      {OPTIONS.map(({ mode: option, Icon, labelKey }) => (
        <button
          key={option}
          type="button"
          aria-pressed={mode === option}
          aria-label={t(labelKey)}
          title={t(labelKey)}
          onClick={() => setMode(option)}
        >
          <Icon />
        </button>
      ))}
    </div>
  );
}
