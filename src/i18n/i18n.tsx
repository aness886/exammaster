import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  dictionaries,
  isLang,
  LANG_LABELS,
  localeOf,
  type Dict,
  type Lang,
} from "./dictionaries";

const STORAGE_KEY = "quizhall.lang";

interface I18nContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Full dictionary for the active language. */
  t: Dict;
  /** BCP-47 locale for the active language (dates, numbers). */
  locale: string;
  /** Text direction for the active language. */
  dir: "ltr" | "rtl";
}

const I18nContext = createContext<I18nContextValue | null>(null);

function initialLang(): Lang {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isLang(stored)) return stored;
  } catch {
    // localStorage unavailable — fall through to default.
  }
  return "en";
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  const dir = LANG_LABELS[lang].dir;
  const locale = localeOf(lang);

  // Reflect the language on <html> so RTL and fonts apply globally.
  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = dir;
  }, [lang, dir]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore persistence failures.
    }
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({ lang, setLang, t: dictionaries[lang], locale, dir }),
    [lang, setLang, locale, dir],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <LangProvider>");
  return ctx;
}

/** Interpolate "Question {i} of {n}" style strings. */
export function interpolate(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in params ? String(params[key]) : `{${key}}`,
  );
}

/** Locale-aware date, e.g. "September 29, 2026". */
export function makeDateFormatter(locale: string, options?: Intl.DateTimeFormatOptions) {
  return (ms: number) => new Date(ms).toLocaleDateString(locale, options);
}

/** DZD currency from a centimes amount. */
/**
 * Format a DZD amount. Chargily has no minor unit for DZD, so amounts are
 * whole dinars throughout the app — do not divide by 100 here.
 */
export function formatDZD(amount: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "DZD",
    maximumFractionDigits: 0,
  }).format(amount);
}
