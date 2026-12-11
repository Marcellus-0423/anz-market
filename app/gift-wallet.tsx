"use client";

import { Check, Gift, LogIn, QrCode, Wallet } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useRef, useState } from "react";
import { GIFT_PROGRAM_VALUES, type GiftCard, type GiftScan, type GiftWallet } from "../lib/gift-wallet";
import { formatMoney } from "../lib/market";
import { MarketRequestError, marketRequest, requestError } from "../lib/market-client";
import { giftRequest, GiftResult, type WalletSession } from "./gift-scan";
import { GiftCardDeck } from "./gift-card-deck";
import { Dialog } from "./market-ui";

function GiftCode({ scan, session, onChange, onComplete, onClose, onRenew, busy, actionError }: {
  scan: GiftScan; session: WalletSession; onChange: (scan: GiftScan) => void; onComplete: () => void;
  onClose: () => void; onRenew: () => void; busy: boolean; actionError: string;
}) {
  const { accountId, demo } = session;
  const { code, status, expiresAt } = scan;
  const [syncError, setSyncError] = useState("");
  const [expiredLocally, setExpiredLocally] = useState(false);

  useEffect(() => {
    if (status !== "ready") return;
    const controller = new AbortController();
    let checking = false;
    async function check() {
      if (checking || document.hidden) return;
      checking = true;
      if (expiresAt && Date.now() >= expiresAt) setExpiredLocally(true);
      try {
        const result = await giftRequest({ accountId, demo }, { action: "gift-scan", code }, controller.signal);
        if (controller.signal.aborted) return;
        setSyncError("");
        if (result.status !== "ready") onChange(result);
        if (result.status === "done") onComplete();
      } catch (cause) {
        if (!controller.signal.aborted) {
          if (cause instanceof MarketRequestError && cause.status === 404) setExpiredLocally(true);
          setSyncError(requestError(cause));
        }
      } finally { checking = false; }
    }
    const timer = window.setInterval(() => void check(), 3000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
    };
  }, [accountId, demo, code, status, expiresAt, onChange, onComplete]);

  const purchase = scan.kind === "purchase";
  const path = "/#quay-the/" + code;
  return <Dialog title={purchase ? "Mã mua thẻ" : "Mã thanh toán"} onDismiss={onClose}>
    <div className="gift-code">
      {status === "done" ? <><GiftResult scan={scan} /><button className="button button-primary" type="button" onClick={onClose}>Về Ví</button></>
        : status === "expired" || expiredLocally ? <>
          <p role="status">Mã đã hết hạn. Mở mã mới để tiếp tục tại quầy.</p>
          <button className="button button-primary" type="button" onClick={onRenew} disabled={busy}>{busy ? "Đang lấy mã…" : "Lấy mã mới"}</button>
        </> : <>
          <p className="gift-code-amount"><span>{purchase ? "Mệnh giá thẻ" : "Số dư có thể dùng"}</span><strong>{formatMoney(purchase ? scan.faceValue : scan.balance)}</strong></p>
          <p>{purchase ? "Đưa mã cho nhân viên và thanh toán tiền mua thẻ tại quầy." : "Đưa mã này cho nhân viên quét để thanh toán."}</p>
          <figure>
            <QRCodeSVG value={new URL(path, window.location.origin).href} size={248} level="M" marginSize={4}
              fgColor="#000000" bgColor="#ffffff" role="img" title={purchase ? "QR mua thẻ quà tặng" : "QR thanh toán một lần"} />
            <figcaption>{code}</figcaption>
          </figure>
          {expiresAt && <small>Mã dùng một lần, đến {new Date(expiresAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}.</small>}
          {demo && <a className="button button-outline" href={path}>Mô phỏng quét tại quầy</a>}
        </>}
      {(actionError || syncError) && <p className="field-error" role="alert">{actionError || syncError}</p>}
    </div>
  </Dialog>;
}

export function GiftWalletPage({ accountId, demo, canManage, signIn }: {
  accountId: string | null; demo: boolean; canManage: boolean; signIn: string;
}) {
  const [wallet, setWallet] = useState<GiftWallet | null>(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState(10000);
  const [scan, setScan] = useState<GiftScan | null>(null);
  const [selectedCard, setSelectedCard] = useState<GiftCard | null>(null);
  const purchaseRequest = useRef<{ value: number; id: string } | null>(null);
  const loading = useRef<AbortController | null>(null);
  const cardsHeading = useRef<HTMLHeadingElement>(null);
  const refresh = useCallback(async () => {
    loading.current?.abort();
    const controller = new AbortController();
    loading.current = controller;
    try {
      const current = await marketRequest<GiftWallet>(undefined, "?gift-wallet", controller.signal);
      if (controller.signal.aborted) return;
      if (current.accountId !== accountId || current.demo !== demo) {
        setWallet(null);
        setScan(null);
        setLoadError("Tài khoản vừa thay đổi. Hãy tải lại trang.");
        return;
      }
      setWallet(current);
      setLoadError("");
    } catch (cause) {
      if (!controller.signal.aborted) setLoadError(requestError(cause));
    }
  }, [accountId, demo]);
  useEffect(() => {
    void refresh();
    const resume = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", resume);
    return () => {
      loading.current?.abort();
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("pageshow", resume);
    };
  }, [refresh]);

  const faceValue = wallet?.denominations.includes(choice) ? choice : wallet?.denominations[0];
  const active = wallet?.cards.filter((card) => card.balance > 0) ?? [];
  const spent = wallet?.cards.filter((card) => card.balance === 0) ?? [];
  async function openCode(card: GiftCard | null) {
    if (!accountId || busy || (!card && !faceValue)) return;
    setBusy(true);
    setActionError("");
    try {
      if (!card && purchaseRequest.current?.value !== faceValue) {
        purchaseRequest.current = { value: faceValue!, id: crypto.randomUUID() };
      }
      const result = await giftRequest({ accountId, demo }, card
        ? { action: "gift-pay-code", cardId: card.id }
        : { action: "gift-buy", faceValue, requestId: purchaseRequest.current!.id });
      setSelectedCard(card);
      setScan(result);
      if (!card) purchaseRequest.current = null;
    } catch (cause) {
      setActionError(requestError(cause));
      void refresh();
    } finally { setBusy(false); }
  }
  const closeCode = () => {
    setScan(null);
    setActionError("");
    void refresh();
    if (scan?.status === "done") requestAnimationFrame(() => {
      cardsHeading.current?.focus({ preventScroll: true });
      cardsHeading.current?.scrollIntoView({ block: "start" });
    });
  };

  return <section className="page-section gift-wallet">
    <div className="section-heading"><h1>Ví</h1>{canManage && <a className="button button-outline" href="#quay-the"><QrCode size={18} /> Quầy thẻ quà tặng</a>}</div>
    {demo && <p className="gift-demo">Ví thử · Các giao dịch dùng số dư mô phỏng.</p>}
    {loadError && <p className="field-error" role="alert">{loadError} <button type="button" className="text-button underlined" onClick={refresh}>Thử lại</button></p>}
    {!wallet && !loadError && <p role="status" className="loading-panel">Đang mở Ví…</p>}
    {wallet && <div className="gift-wallet-layout">
      <section className="gift-owned">
        <div className="gift-owned-heading">
          <h2 ref={cardsHeading} tabIndex={-1}><Wallet size={23} aria-hidden="true" />{accountId ? "Thẻ của tôi" : "Xem trước thẻ"}</h2>
          {accountId && <p className="gift-total"><span>Tổng số dư</span><strong>{formatMoney(active.reduce((sum, card) => sum + card.balance, 0))}</strong></p>}
        </div>
        {accountId && !wallet.cards.length && <p className="gift-empty">Ví chưa có thẻ quà tặng.</p>}
        {(active.length > 0 || !spent.length) && <GiftCardDeck cards={active} previewValue={faceValue} busy={busy} onPay={openCode} />}
        {spent.length > 0 && <details className="gift-spent" open={!active.length}>
          <summary>Thẻ đã dùng hết ({spent.length})</summary>
          <GiftCardDeck cards={spent} />
        </details>}
      </section>
      <section className="gift-store panel">
        <div className="gift-store-body">
          <h2>Mua thẻ tại quầy</h2>
          <p>Chọn mệnh giá và thanh toán tại quầy. Thẻ sẽ xuất hiện trong Ví khi thu ngân xác nhận.</p>
          <fieldset className="gift-denominations"><legend>Mệnh giá</legend>
            {wallet.denominations.map((value) => <label key={value}>
              <input type="radio" name="gift-face-value" value={value} checked={faceValue === value} onChange={() => setChoice(value)} />
              <span className="gift-option">
                {GIFT_PROGRAM_VALUES.includes(value)
                  ? <img src={"/market/gift-cards/" + value + ".webp"} alt="" width={76} height={48} />
                  : <Gift size={28} aria-hidden="true" />}
                <b>{formatMoney(value)}</b><Check className="gift-option-check" size={16} aria-hidden="true" />
              </span>
            </label>)}
          </fieldset>
          {accountId ? <button type="button" className="button button-primary" disabled={busy} onClick={() => void openCode(null)}><Gift size={18} /> Mua thẻ</button>
            : <a className="button button-primary" target="_top" href={signIn}><LogIn size={18} /> Đăng nhập để mở Ví</a>}
        </div>
      </section>
    </div>}
    {actionError && !scan && <p className="field-error" role="alert">{actionError}</p>}
    {scan && accountId && <GiftCode key={scan.code} scan={scan} session={{ accountId, demo }} onChange={setScan} onComplete={refresh}
      onClose={closeCode} onRenew={() => void openCode(selectedCard)} busy={busy} actionError={actionError} />}
  </section>;
}
