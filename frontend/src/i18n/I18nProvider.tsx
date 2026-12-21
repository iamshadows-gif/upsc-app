import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Lang, LocalizedText } from "../types/api";
import { loadPrefs, savePrefs } from "../state/storage";
import { en, type MessageKey } from "./en";
import { hi } from "./hi";

const DICTS: Record<Lang, Record<MessageKey, string>> = { en, hi };

export interface PickedText {
  text: string;
  /** language of the text actually returned */
  lang: Lang;
  /** true when the preferred language was missing and the other one was used */
  fallback: boolean;
  missing: boolean;
}

export function pickText(value: LocalizedText | null | undefined, lang: Lang): PickedText {
  const other: Lang = lang === "en" ? "hi" : "en";
  const preferred = value?.[lang];
  if (typeof preferred === "string" && preferred.trim() !== "") return { text: preferred, lang, fallback: false, missing: false };
  const alt = value?.[other];
  if (typeof alt === "string" && alt.trim() !== "") return { text: alt, lang: other, fallback: true, missing: false };
  return { text: "", lang, fallback: false, missing: true };
}

export type TFunction = (key: MessageKey, params?: Record<string, string | number>) => string;

interface I18nValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: TFunction;
  /** plain string for a localized value (with fallback), for aria-labels etc. */
  text: (value: LocalizedText | null | undefined) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => loadPrefs().language);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    savePrefs({ language: l });
  }, []);

  const t = useCallback<TFunction>(
    (key, params) => {
      let s: string = DICTS[lang][key] ?? en[key] ?? "";
      if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
      return s;
    },
    [lang],
  );

  const text = useCallback((v: LocalizedText | null | undefined) => pickText(v, lang).text, [lang]);
  const value = useMemo(() => ({ lang, setLang, t, text }), [lang, setLang, t, text]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}
