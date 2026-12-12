"use client";

import { useLanguage } from "./language";
import JsBarcode from "jsbarcode";
import { useCallback, useEffect, useState } from "react";
import { giftBarcodeDigits, type GiftCard, type GiftScan } from "../lib/gift-wallet";

import { MarketRequestError, requestError } from "../lib/market-client";
import { giftRequest, useGiftScanStatus } from "./gift-scan";

function BarcodeImage({ code, label }: { code: string; label: string }) {
  const { t } = useLanguage();
  const digits = giftBarcodeDigits(code);
  const draw = useCallback((svg: SVGSVGElement | null) => {
    if (!svg || !svg.parentElement || !digits) return;
    JsBarcode(svg, digits, {
      format: "CODE128C", width: 1, height: 48, displayValue: false,
      background: "#ffffff", lineColor: "#000000", margin: 0, marginLeft: 12, marginRight: 12,
    });
    const frame = svg.parentElement;
    const modules = svg.viewBox.baseVal.width;
    // Keep every narrow bar the same number of screen pixels, including after rotation.
    const fit = () => {
      const density = window.devicePixelRatio || 1;
      const pixelsPerModule = Math.floor(frame.clientWidth * density / modules);
      svg.style.width = pixelsPerModule > 0 ? (pixelsPerModule * modules / density) + "px" : "100%";
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(frame);
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [digits]);

  if (!digits) return <span>{t("Nhập mã")} {code} {t("tại quầy.")}</span>;
  return <>
    <span className="gift-barcode-frame"><svg ref={draw} className="gift-barcode-image" preserveAspectRatio="none" role="img" aria-label={label} /></span>
    <span className="gift-barcode-digits" aria-label={t("Mã số ") + digits}>{digits.match(/.{1,4}/g)?.join(" ")}</span>
  </>;
}

export function GiftBarcodeBack({ card, accountId, refreshWallet }: {
  card: GiftCard; accountId: string; refreshWallet: () => void;
}) {
  const { t, formatMoney, locale } = useLanguage();
  const { id } = card;
  const spent = card.balance === 0;
  const [scan, setScan] = useState<GiftScan | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const { expired, syncError } = useGiftScanStatus(scan, accountId, setScan, refreshWallet);

  useEffect(() => {
    if (spent) return;
    const controller = new AbortController();
    giftRequest(accountId, { action: "gift-pay-code", cardId: id }, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setScan(result);
        if (result.status === "done") refreshWallet();
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setError(requestError(cause));
        if (cause instanceof MarketRequestError && (cause.status === 404 || cause.status === 409)) refreshWallet();
      });
    return () => controller.abort();
  }, [accountId, id, spent, attempt, refreshWallet]);

  function retry() {
    setScan(null);
    setError("");
    setAttempt((value) => value + 1);
  }

  if (spent) return <>
    <BarcodeImage code={id} label={t("Mã vạch tra cứu thẻ đã dùng hết")} />
    <small>{t("Thẻ đã dùng hết")}</small>
  </>;
  if (scan?.status === "done") return <strong role="status">
    {t("Đã thanh toán")}{scan.receipt ? " " + formatMoney(scan.receipt.amount) : ""}
  </strong>;
  if (expired || error) return <>
    <span role="status">{expired ? t("Mã thanh toán đã hết hạn.") : error}</span>
    <button className="button button-outline" type="button" onClick={retry}>{expired ? t("Lấy mã mới") : t("Thử lại")}</button>
  </>;
  if (!scan) return <span role="status">{t("Đang lấy mã vạch…")}</span>;
  return <>
    <BarcodeImage code={scan.code} label={t("Mã vạch để thu ngân quét thanh toán")} />
    {scan.expiresAt && <small>{t("Dùng một lần đến @", new Date(scan.expiresAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }))}</small>}
    {syncError && <small role="status">{t(syncError)}</small>}
  </>;
}
