"use client";

import { LanguagePicker, useLanguage } from "./language";
import { ChevronsUp } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import "./market-welcome.css";

const seenKey = "anz.welcome.seen";

export default function MarketWelcome() {
  const { t } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  const start = useRef<number | null>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog?.showModal || location.hash || location.search) return;
    try {
      if (sessionStorage.getItem(seenKey)) return;
    } catch { /* Storage may be disabled. */ }

    dialog.showModal();
    const close = () => dialog.close();
    window.addEventListener("hashchange", close);
    return () => {
      window.removeEventListener("hashchange", close);
      dialog.close();
    };
  }, []);

  function enter() {
    const dialog = ref.current;
    if (!dialog?.open || dialog.dataset.leaving) return;
    try {
      sessionStorage.setItem(seenKey, "1");
    } catch { /* Continue without saving. */ }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dialog.close();
      return;
    }
    dialog.dataset.leaving = "true";
    const slide = dialog.animate(
      [{ transform: "translateY(0)" }, { transform: "translateY(-100%)" }],
      { duration: 390, easing: "cubic-bezier(.22,.7,.25,1)", fill: "forwards" },
    );
    slide.onfinish = () => dialog.close();
  }

  return (
    <dialog ref={ref} className="market-welcome" aria-label={t("Chào mừng đến ANZ MARKET")}
      onCancel={event => { event.preventDefault(); enter(); }}
      onWheel={event => { if (!event.ctrlKey && event.deltaY > 0) enter(); }}
      onPointerDown={event => {
        if (!event.isPrimary) { start.current = null; return; }
        start.current = event.clientY;
      }}
      onPointerMove={event => {
        if (start.current !== null && start.current - event.clientY > 36) enter();
      }}
      onPointerUp={event => {
        if (start.current !== null && start.current - event.clientY > 36) enter();
        start.current = null;
      }}
      onPointerCancel={() => { start.current = null; }}
      onKeyDown={event => {
        if (["ArrowDown", "PageDown"].includes(event.key)) { event.preventDefault(); enter(); }
      }}>
      <LanguagePicker />
      <div className="welcome-brand">ANZ MARKET</div>
      <div className="welcome-art" aria-hidden="true" />
      <button type="button" onClick={enter}>
        <ChevronsUp size={26} aria-hidden="true" />
        <span className="welcome-touch">{t("Vuốt lên")}</span>
        <span className="welcome-wheel">{t("Cuộn xuống")}</span>
        {t(" để vào cửa hàng")}
      </button>
    </dialog>
  );
}
