"use client";

import { useLanguage } from "./language";
import { ScanLine } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { readGiftCode, type GiftScan } from "../lib/gift-wallet";

import { requestError } from "../lib/market-client";
import { giftRequest, GiftResult } from "./gift-scan";

export function GiftCounter({ initialCode, accountId }: { initialCode: string; accountId: string }) {
  const { t, formatMoney } = useLanguage();
  const [input, setInput] = useState(initialCode);
  const [scan, setScan] = useState<GiftScan | null>(null);
  const [total, setTotal] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const requestId = useRef("");

  useEffect(() => {
    if (!initialCode) return;
    const controller = new AbortController();
    giftRequest(accountId, { action: "gift-scan", code: initialCode }, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setScan(data); })
      .catch((cause) => { if (!controller.signal.aborted) setError(requestError(cause)); });
    return () => controller.abort();
  }, [initialCode, accountId, attempt]);

  function lookup(event: FormEvent) {
    event.preventDefault();
    const code = readGiftCode(input);
    if (!code) { setError(t("Quét mã trong Ví hoặc nhập đầy đủ mã mua thẻ hay mã thanh toán.")); return; }
    setError("");
    setScan(null);
    setConfirmed(false);
    if (code === initialCode) setAttempt((value) => value + 1);
    else window.location.hash = "quay-the/" + code;
  }

  const billTotal = /^\d+$/.test(total.trim()) ? Number(total) : 0;
  const validBill = Number.isSafeInteger(billTotal) && billTotal > 0;
  const amount = scan && validBill ? Math.min(scan.balance, billTotal) : 0;
  async function confirm(event: FormEvent) {
    event.preventDefault();
    if (!scan || scan.status !== "ready" || working) return;
    if (scan.kind === "payment" && !amount) return;
    if (!requestId.current) requestId.current = crypto.randomUUID();
    setWorking(true);
    setError("");
    try {
      const result = await giftRequest(accountId, {
        action: scan.kind === "purchase" ? "gift-issue" : "gift-redeem",
        code: scan.code, billTotal, expectedAmount: amount, requestId: requestId.current,
      });
      setConfirmed(true);
      setScan(result);
    } catch (cause) {
      setError(requestError(cause));
      setAttempt((value) => value + 1);
    } finally { setWorking(false); }
  }

  return <section className="page-section gift-counter">
    <div className="section-heading"><h1>{t("Quầy thẻ quà tặng")}</h1></div>
    {!scan && <div className="panel gift-counter-panel">
      <h2><ScanLine size={22} aria-hidden="true" /> {t("Quét mã của khách")}</h2>
      <form className="coupon-field" onSubmit={lookup}>
        <input aria-label={t("Mã thẻ quà tặng")} placeholder={t("Quét mã vạch, QR hoặc nhập mã")} autoComplete="off" autoCapitalize="characters"
          spellCheck={false} value={input} onChange={(event) => setInput(event.target.value)} />
        <button className="button button-primary" type="submit">{t("Tra mã")}</button>
      </form>
      {initialCode && !error && <p role="status">{t("Đang kiểm tra mã…")}</p>}
    </div>}
    {scan && <div className="panel gift-counter-panel">
      {scan.status === "done" ? <GiftResult scan={scan} previous={!confirmed} /> : scan.status === "expired" ? (
        <p role="status">{t("Mã đã hết hạn. Hãy yêu cầu khách mở mã thanh toán mới trong Ví.")}</p>
      ) : <form onSubmit={confirm} className="gift-counter-form">
        <h2>{scan.kind === "purchase" ? t("Bán thẻ quà tặng") : t("Thanh toán bằng thẻ quà tặng")}</h2>
        {scan.kind === "purchase" ? <>
          <dl className="totals"><div className="grand-total"><dt>{t("Cần thu tại quầy")}</dt><dd>{formatMoney(scan.faceValue)}</dd></div></dl>
          <p>{t("Thẻ sẽ vào Ví của khách ngay khi bạn xác nhận đã thu tiền.")}</p>
        </> : <>
          <dl className="totals"><div><dt>{t("Số dư thẻ")}</dt><dd>{formatMoney(scan.balance)}</dd></div></dl>
          <label className="gift-field">{t("Tổng hóa đơn (Ft)")}
            <input inputMode="numeric" pattern="[0-9]+" required value={total} onChange={(event) => setTotal(event.target.value)} placeholder={t("Nhập số tiền trên hóa đơn")} />
          </label>
          {validBill && <dl className="totals" aria-live="polite">
            <div><dt>{t("Trả từ thẻ")}</dt><dd>{formatMoney(amount)}</dd></div>
            <div><dt>{t("Còn phải thu")}</dt><dd>{formatMoney(billTotal - amount)}</dd></div>
          </dl>}
        </>}
        <button className="button button-primary" type="submit" disabled={working || (scan.kind === "payment" && !amount)}>
          {working ? t("Đang xác nhận…") : scan.kind === "purchase" ? t("Đã thu tiền · Phát hành thẻ") : t("Xác nhận thanh toán")}
        </button>
      </form>}
      <a className="button button-outline" href="#quay-the">{t("Quét mã khác")}</a>
    </div>}
    {error && <p role="alert" className="field-error">{t(error)}</p>}
    <a className="button button-outline" href="#vi">{t("Về Ví")}</a>
  </section>;
}
