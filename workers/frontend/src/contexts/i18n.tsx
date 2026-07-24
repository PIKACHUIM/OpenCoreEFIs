import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Lang = "zh-CN" | "en-US";
type I18nMessages = Record<string, string | Record<string, unknown>>;

interface I18nContextType {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
  messages: Record<string, unknown>;
}

const I18nContext = createContext<I18nContextType | null>(null);

function getNested(obj: Record<string, unknown>, path: string): string {
  const parts = path.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === "object") {
      current = (current as Record<string, unknown>)[part];
    } else {
      return path;
    }
  }
  return typeof current === "string" ? current : path;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    const saved = localStorage.getItem("lang");
    return (saved === "en-US" || saved === "zh-CN") ? saved : "zh-CN";
  });
  const [messages, setMessages] = useState<Record<string, unknown>>({});

  useEffect(() => {
    import(`../i18n/${lang}.json`).then((m) => {
      setMessages(m.default || m);
    });
  }, [lang]);

  useEffect(() => {
    localStorage.setItem("lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const t = (key: string) => getNested(messages, key);

  return (
    <I18nContext.Provider value={{ lang, setLang, t, messages }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
