"use client";

import { createContext, useContext, useLayoutEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import messages from "./messages.json";
import "./language.css";

export type Language = "vi" | "hu" | "en";
const labels = { vi: "Tiếng Việt", hu: "Magyar", en: "English" };
const locales = { vi: "vi-VN", hu: "hu-HU", en: "en-GB" };
const key = "anz.language";
const dictionary: Record<string, string[]> = messages;
const Context = createContext<{ language: Language; change: (language: Language) => void } | null>(null);

// The server sends these messages with the amounts already filled in.
const dynamic = Object.keys(messages).filter(k => k.includes("@")).map(k => ({
  k, pattern: new RegExp("^" + k.split("@").map(part => part.replaceAll(".", "\\.")).join("([0-9.,\\s]+)") + "$"),
}));

function translator(language: Language) {
  const locale = locales[language];
  const formatNumber = new Intl.NumberFormat(locale).format;
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "Europe/Budapest" });
  function t(text: string, ...args: (string | number)[]) {
    let source = text.trim();
    if (language !== "vi" && !Object.hasOwn(dictionary, source) && /\d/.test(source)) {
      for (const { k, pattern } of dynamic) {
        const match = pattern.exec(source);
        if (match) {
          source = k;
          args = match.slice(1).map(value => formatNumber(Number(value.replaceAll(".", ""))));
          break;
        }
      }
    }
    const translated = language === "vi" ? source : dictionary[source]?.[language === "hu" ? 0 : 1] ?? source;
    let index = 0;
    return text.replace(text.trim(), () => translated.replaceAll("@", () => String(args[index++] ?? "@")));
  }
  function productName(name: string) {
    if (language === "vi") return name;
    if (name === "Mì Buldak Quattro Cheese") return language === "hu" ? "Buldak Quattro Cheese tészta" : "Buldak Quattro Cheese noodles";
    if (name === "Coca-Cola Zero vị vani 330 ml") return language === "hu" ? "Coca-Cola Zero vanília 330 ml" : "Coca-Cola Zero Vanilla 330 ml";
    return name;
  }
  return { t, locale, productName, formatNumber, formatMoney: (amount: number) => formatNumber(amount) + "\u00a0Ft",
    formatDate: (value: string) => date.format(new Date(value)) };
}

let sessionLanguage: Language | undefined;
function readLanguage(): Language {
  if (sessionLanguage) return sessionLanguage;
  try {
    const saved = localStorage.getItem(key);
    if (saved === "hu" || saved === "en") return saved;
  } catch { /* Storage is optional. */ }
  return "vi";
}
function subscribe(update: () => void) {
  window.addEventListener("anz-language", update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener("anz-language", update);
    window.removeEventListener("storage", update);
  };
}
function change(next: Language) {
  try {
    localStorage.setItem(key, next);
    sessionLanguage = undefined;
  } catch { sessionLanguage = next; }
  window.dispatchEvent(new Event("anz-language"));
}
export function LanguageProvider({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore(subscribe, readLanguage, (): Language => "vi");
  const value = useMemo(() => ({ language, change }), [language]);
  useLayoutEffect(() => {
    document.documentElement.lang = language;
    const { t } = translations[language];
    document.title = t("ANZ MARKET Vegyesbolt | Tạp hóa, ưu đãi và tích điểm");
    document.querySelector('meta[name="description"]')?.setAttribute("content", t("Tìm thực phẩm, đồ uống và đồ dùng hằng ngày tại tạp hóa ANZ MARKET. Xem ưu đãi, tích điểm và theo dõi đơn hàng."));
  }, [language]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

const translations = { vi: translator("vi"), hu: translator("hu"), en: translator("en") };
export function useLanguage() {
  const context = useContext(Context);
  if (!context) throw new Error("Missing LanguageProvider");
  return { ...context, ...translations[context.language] };
}

export function LanguagePicker({ inline = false }: { inline?: boolean }) {
  const { language, change } = useLanguage();
  const label = { vi: "Ngôn ngữ", hu: "Nyelv", en: "Language" }[language];
  if (inline) {
    return <div className="welcome-languages" role="group" aria-label={label}
      onPointerDown={event => event.stopPropagation()}>
      {(Object.keys(labels) as Language[]).map(id => (
        <button key={id} type="button" lang={id} aria-label={labels[id]} title={labels[id]}
          aria-pressed={language === id} onClick={() => change(id)}>{id.toUpperCase()}</button>
      ))}
    </div>;
  }
  return <label className="anz-language" onPointerDown={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
    <span aria-hidden="true">{language.toUpperCase()} ▾</span>
    <select aria-label={label}
      value={language} onChange={event => change(event.target.value as Language)}>
      {Object.entries(labels).map(([id, label]) => <option key={id} lang={id} value={id}>{label}</option>)}
    </select>
  </label>;
}
