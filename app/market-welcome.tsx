"use client";

import { LanguagePicker, useLanguage } from "./language";
import { ChevronsUp, Mouse, ShoppingBag, TicketPercent } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import "./market-welcome.css";

const seenKey = "anz.welcome.seen";
const replay = "?welcome=1";

function rememberEntry() {
  if (location.search === replay) history.replaceState(history.state, "", location.pathname + location.hash);
  try {
    sessionStorage.setItem(seenKey, "1");
  } catch { /* Continue without saving. */ }
}

export default function MarketWelcome() {
  const { t } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const start = useRef<number | null>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog?.showModal || location.hash || (location.search && location.search !== replay)) return;
    try {
      if (location.search !== replay && sessionStorage.getItem(seenKey)) return;
    } catch { /* Storage may be disabled. */ }

    dialog.showModal();
    heading.current?.focus({ preventScroll: true });
    const close = () => {
      if (!dialog.open) return;
      rememberEntry();
      dialog.close();
    };
    window.addEventListener("hashchange", close);
    return () => {
      window.removeEventListener("hashchange", close);
      dialog.close();
    };
  }, []);

  function enter() {
    const dialog = ref.current;
    if (!dialog?.open || dialog.dataset.leaving) return;
    rememberEntry();
    if (!dialog.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) {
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
      <div className="welcome-scene" aria-hidden="true" />
      <div className="welcome-top">
        <button type="button" className="welcome-brand" onClick={enter} aria-label={t("ANZ MARKET · Trang chủ")}>
          <span aria-hidden="true" />ANZ MARKET
        </button>
        <LanguagePicker inline />
        <a className="welcome-offers" href="#uu-dai">
          <TicketPercent size={18} aria-hidden="true" />{t("Ưu đãi")}
        </a>
      </div>
      <div className="welcome-copy">
        <p className="welcome-kicker">{t("Tạp hóa trực tuyến")}</p>
        <h1 ref={heading} tabIndex={-1}>{t("Món quen")} <em>{t("mỗi ngày.")}</em></h1>
        <p className="welcome-description">{t("Ghé lấy tại cửa hàng hoặc để ANZ giao tận nhà.")}</p>
        <button type="button" className="welcome-enter" onClick={enter}>
          {t("Vào cửa hàng")}<ShoppingBag size={21} strokeWidth={1.7} aria-hidden="true" />
        </button>
      </div>
      <button type="button" className="welcome-gesture" onClick={enter}>
        <span className="welcome-touch"><ChevronsUp size={21} aria-hidden="true" />{t("Vuốt lên")}</span>
        <span className="welcome-wheel"><Mouse size={21} strokeWidth={1.5} aria-hidden="true" />{t("Cuộn xuống")}</span>
        <span className="visually-hidden">{t(" để vào cửa hàng")}</span>
      </button>
    </dialog>
  );
}
