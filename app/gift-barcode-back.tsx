"use client";

import JsBarcode from "jsbarcode";
import { useCallback, useEffect, useState } from "react";
import { giftBarcodeDigits, type GiftCard, type GiftScan } from "../lib/gift-wallet";
import { formatMoney } from "../lib/market";
import { MarketRequestError, requestError } from "../lib/market-client";
import { giftRequest, useGiftScanStatus } from "./gift-scan";

function BarcodeImage({ code, label }: { code: string; label: string }) {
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

  if (!digits) return <span>Nhập mã {code} tại quầy.</span>;
  return <>
    <span className="gift-barcode-frame"><svg ref={draw} className="gift-barcode-image" role="img" aria-label={label} /></span>
    <span className="gift-barcode-digits" aria-label={"Mã số " + digits}>{digits.match(/.{1,4}/g)?.join(" ")}</span>
  </>;
}

export function GiftBarcodeBack({ card, accountId, refreshWallet }: {
  card: GiftCard; accountId: string; refreshWallet: () => void;
}) {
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
    <strong>Thẻ đã dùng hết</strong>
    <BarcodeImage code={id} label="Mã vạch tra cứu thẻ đã dùng hết" />
  </>;
  if (scan?.status === "done") return <strong role="status">
    Đã thanh toán{scan.receipt ? " " + formatMoney(scan.receipt.amount) : ""}
  </strong>;
  if (expired || error) return <>
    <span role="status">{expired ? "Mã thanh toán đã hết hạn." : error}</span>
    <button className="button button-outline" type="button" onClick={retry}>{expired ? "Lấy mã mới" : "Thử lại"}</button>
  </>;
  if (!scan) return <span role="status">Đang lấy mã vạch…</span>;
  return <>
    <strong>Mã vạch thanh toán</strong>
    <BarcodeImage code={scan.code} label="Mã vạch để thu ngân quét thanh toán" />
    {scan.expiresAt && <small>Dùng một lần đến {new Date(scan.expiresAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</small>}
    {syncError && <small role="status">{syncError}</small>}
  </>;
}
