"use client";

import { useLanguage } from "./language";
import { CircleCheck } from "lucide-react";
import { useEffect, useState } from "react";

import { MarketRequestError, marketRequest, requestError } from "../lib/market-client";
import type { GiftScan } from "../lib/gift-wallet";

export function giftRequest(accountId: string, input: Record<string, unknown>, signal?: AbortSignal) {
  return marketRequest<GiftScan>({ ...input, accountId }, "", signal);
}

export function useGiftScanStatus(scan: GiftScan | null, accountId: string, onChange: (result: GiftScan) => void, onComplete: () => void) {
  const code = scan?.code;
  const status = scan?.status;
  const expiresAt = scan?.expiresAt;
  const [unavailable, setUnavailable] = useState("");
  const [failure, setFailure] = useState<{ code: string; message: string } | null>(null);

  useEffect(() => {
    if (!code || status !== "ready") return;
    const controller = new AbortController();
    let checking = false;
    const check = async () => {
      if (checking || document.hidden) return;
      checking = true;
      try {
        const result = await giftRequest(accountId, { action: "gift-scan", code }, controller.signal);
        if (controller.signal.aborted) return;
        setFailure(null);
        if (result.status !== "ready") onChange(result);
        if (result.status === "done") onComplete();
      } catch (cause) {
        if (controller.signal.aborted) return;
        if (cause instanceof MarketRequestError && cause.status === 404) setUnavailable(code);
        setFailure({ code, message: requestError(cause) });
      } finally { checking = false; }
    };
    const timer = window.setInterval(check, 3000);
    const deadline = expiresAt ? window.setTimeout(() => setUnavailable(code), Math.max(0, expiresAt - Date.now())) : undefined;
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    return () => {
      controller.abort();
      window.clearTimeout(deadline);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
    };
  }, [accountId, code, status, expiresAt, onChange, onComplete]);

  return {
    expired: status === "expired" || code === unavailable || (expiresAt != null && expiresAt <= Date.now()),
    syncError: failure && failure.code === code ? failure.message : "",
  };
}

export function GiftResult({ scan, previous = false }: { scan: GiftScan; previous?: boolean }) {
  const { t, formatMoney, locale } = useLanguage();
  const receipt = scan.receipt;
  const title = receipt
    ? (previous ? t("Mã này đã được thanh toán") : t("Đã thanh toán bằng thẻ"))
    : t("Thẻ đã được thêm vào Ví");
  return (
    <div className="gift-result" role="status">
      <CircleCheck size={30} aria-hidden="true" />
      <h3>{title}</h3>
      <dl className="totals">
        {receipt ? <>
          <div><dt>{t("Tổng hóa đơn")}</dt><dd>{formatMoney(receipt.billTotal)}</dd></div>
          <div><dt>{t("Đã trả bằng thẻ")}</dt><dd>{formatMoney(receipt.amount)}</dd></div>
          <div className="grand-total"><dt>{t("Còn phải trả")}</dt><dd>{formatMoney(receipt.billTotal - receipt.amount)}</dd></div>
          <div><dt>{t("Số dư thẻ sau giao dịch")}</dt><dd>{formatMoney(receipt.balanceAfter)}</dd></div>
        </> : <>
          <div><dt>{t("Mệnh giá")}</dt><dd>{formatMoney(scan.faceValue)}</dd></div>
          <div><dt>{t("Số dư hiện tại")}</dt><dd>{formatMoney(scan.balance)}</dd></div>
        </>}
      </dl>
      {scan.confirmedAt && <small>{new Date(scan.confirmedAt).toLocaleString(locale, {
        dateStyle: "short", timeStyle: "short", timeZone: "Europe/Budapest",
      })}</small>}
    </div>
  );
}
