"use client";

import { useLanguage } from "./language";
import { Check, Gift, LogIn, QrCode, Wallet } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useRef, useState } from "react";
import { GIFT_PROGRAM_VALUES, type GiftCard, type GiftScan, type GiftWallet } from "../lib/gift-wallet";

import { marketRequest, requestError } from "../lib/market-client";
import { giftRequest, GiftResult, useGiftScanStatus } from "./gift-scan";
import { GiftCardDeck } from "./gift-card-deck";
import { Dialog } from "./market-ui";

function GiftCode({ scan, accountId, onChange, onComplete, onClose, onRenew, busy, actionError }: {
  scan: GiftScan; accountId: string; onChange: (scan: GiftScan) => void; onComplete: () => void;
  onClose: () => void; onRenew: () => void; busy: boolean; actionError: string;
}) {
  const { t, formatMoney, locale } = useLanguage();
  const { code, status, expiresAt } = scan;
  const { expired, syncError } = useGiftScanStatus(scan, accountId, onChange, onComplete);

  const purchase = scan.kind === "purchase";
  const path = "/#quay-the/" + code;
  return <Dialog title={purchase ? t("Mã mua thẻ") : t("Mã thanh toán")} onDismiss={onClose}>
    <div className="gift-code">
      {status === "done" ? <><GiftResult scan={scan} /><button className="button button-primary" type="button" onClick={onClose}>{t("Về Ví")}</button></>
        : expired ? <>
          <p role="status">{t("Mã đã hết hạn. Mở mã mới để tiếp tục tại quầy.")}</p>
          <button className="button button-primary" type="button" onClick={onRenew} disabled={busy}>{busy ? t("Đang lấy mã…") : t("Lấy mã mới")}</button>
        </> : <>
          <p className="gift-code-amount"><span>{purchase ? t("Mệnh giá thẻ") : t("Số dư có thể dùng")}</span><strong>{formatMoney(purchase ? scan.faceValue : scan.balance)}</strong></p>
          <p>{purchase ? t("Đưa mã cho nhân viên và thanh toán tiền mua thẻ tại quầy.") : t("Đưa mã này cho nhân viên quét để thanh toán.")}</p>
          <figure>
            <QRCodeSVG value={new URL(path, window.location.origin).href} size={248} level="M" marginSize={4}
              fgColor="#000000" bgColor="#ffffff" role="img" title={purchase ? t("QR mua thẻ quà tặng") : t("QR thanh toán một lần")} />
            <figcaption>{code}</figcaption>
          </figure>
          {expiresAt && <small>{t("Mã dùng một lần, đến")} {new Date(expiresAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}.</small>}
        </>}
      {(actionError || syncError) && <p className="field-error" role="alert">{t(actionError || syncError)}</p>}
    </div>
  </Dialog>;
}

export function GiftWalletPage({ accountId, canManage, signIn }: {
  accountId: string | null; canManage: boolean; signIn: string;
}) {
  const { t, formatMoney } = useLanguage();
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
      if (current.accountId !== accountId) {
        setWallet(null);
        setScan(null);
        setLoadError("Tài khoản vừa thay đổi. Hãy tải lại trang.");
        return;
      }
      setWallet(current);
      setLoadError("");
    } catch (cause) {
      if (!controller.signal.aborted) {
        setWallet(null);
        setLoadError(requestError(cause));
      }
    }
  }, [accountId]);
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
      const result = await giftRequest(accountId, card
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
    <div className="section-heading"><h1>{t("Ví")}</h1>{canManage && <a className="button button-outline" href="#quay-the"><QrCode size={18} /> {t("Quầy thẻ quà tặng")}</a>}</div>
    {loadError && <p className="field-error" role="alert">{t(loadError)} <button type="button" className="text-button underlined" onClick={refresh}>{t("Thử lại")}</button></p>}
    {!wallet && !loadError && <p role="status" className="loading-panel">{t("Đang mở Ví…")}</p>}
    {wallet && <div className="gift-wallet-layout">
      <section className="gift-owned">
        <div className="gift-owned-heading">
          <h2 ref={cardsHeading} tabIndex={-1}><Wallet size={23} aria-hidden="true" />{accountId ? t("Thẻ của tôi") : t("Ví thẻ quà tặng")}</h2>
          {wallet.cards.length > 1 && <p className="gift-total"><span>{t("Tổng số dư")}</span><strong>{formatMoney(active.reduce((sum, card) => sum + card.balance, 0))}</strong></p>}
        </div>
        {!wallet.cards.length && <p className="gift-empty">{accountId ? t("Ví chưa có thẻ quà tặng.") : t("Đăng nhập để xem thẻ đã mua và số dư của bạn.")}</p>}
        {accountId && active.length > 0 && <GiftCardDeck cards={active} accountId={accountId} refreshWallet={refresh} busy={busy} onPay={openCode} />}
        {accountId && spent.length > 0 && <details className="gift-spent" open={!active.length}>
          <summary>{t("Thẻ đã dùng hết (")}{spent.length})</summary>
          <GiftCardDeck cards={spent} accountId={accountId} refreshWallet={refresh} />
        </details>}
      </section>
      <section className="gift-store panel">
        <div className="gift-store-body">
          <h2>{t("Mua thẻ tại quầy")}</h2>
          <p>{t("Chọn mệnh giá và thanh toán tại quầy. Thẻ sẽ xuất hiện trong Ví khi thu ngân xác nhận.")}</p>
          <fieldset className="gift-denominations"><legend>{t("Mệnh giá")}</legend>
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
          {accountId ? <button type="button" className="button button-primary" disabled={busy} onClick={() => void openCode(null)}><Gift size={18} /> {t("Mua thẻ")}</button>
            : <a className="button button-primary" target="_top" href={signIn}><LogIn size={18} /> {t("Đăng nhập để mở Ví")}</a>}
        </div>
      </section>
    </div>}
    {actionError && !scan && <p className="field-error" role="alert">{t(actionError)}</p>}
    {scan && accountId && <GiftCode key={scan.code} scan={scan} accountId={accountId} onChange={setScan} onComplete={refresh}
      onClose={closeCode} onRenew={() => void openCode(selectedCard)} busy={busy} actionError={actionError} />}
  </section>;
}
