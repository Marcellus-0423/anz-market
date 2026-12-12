"use client";

import { useLanguage } from "./language";
import { FlipHorizontal2, QrCode } from "lucide-react";
import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { GIFT_PROGRAM_VALUES, type GiftCard } from "../lib/gift-wallet";

import { GiftBarcodeBack } from "./gift-barcode-back";

const doubleTapMs = 360;

function GiftPass({ card, compact, back, onPress, hintId, children }: {
  card: GiftCard; compact: boolean; back: boolean;
  onPress: (event: MouseEvent<HTMLButtonElement>) => void; hintId: string; children?: ReactNode;
}) {
  const { t, formatMoney } = useLanguage();
  const denomination = formatMoney(card.faceValue);
  const serial = "•••• " + card.id.slice(-4);
  const artwork = GIFT_PROGRAM_VALUES.includes(card.faceValue);

  const action = compact ? t("Mở thẻ") : back ? t("Xem mặt trước") : t("Xem mã vạch");
  return <div className="gift-pass" data-value={card.faceValue} data-compact={compact || undefined} data-back={back || undefined}>
    <button className="gift-pass-toggle" type="button" aria-describedby={hintId} onClick={onPress}
      aria-label={action + t(", thẻ ") + denomination + t(" kết thúc bằng ") + card.id.slice(-4)} />
    <div className="gift-pass-rotor">
      <div className="gift-pass-face gift-pass-front" aria-hidden={back}>
        {artwork && !compact ? (
          <img className="gift-pass-art" src={"/market/gift-cards/" + card.faceValue + ".webp"}
            width={856} height={540} alt={t("Thẻ quà tặng ANZ MARKET ") + denomination + ", " + serial} />
        ) : <>
          <span className="gift-pass-brand">
            <img src="/market/anz-logo-mobile.svg" width={42} height={30} alt="" />
            <strong>ANZ MARKET</strong>
            {compact && <><span className="gift-pass-serial">{serial}</span><b className="gift-peek-value">{denomination}</b></>}
          </span>
          {!compact && <span className="gift-pass-amount"><span>{t("Mệnh giá")}</span><b>{denomination}</b></span>}
        </>}
      </div>
      <div className="gift-pass-face gift-pass-back" aria-hidden={!back}>
        {back && <>
          <div className="gift-back-heading">
            <h3>{t("Thẻ quà tặng")}</h3>
            <span className="gift-back-issuer">
              <img src="/market/anz-logo-mobile.svg" width={42} height={30} alt="" />
              <span>ANZ MARKET</span>
            </span>
            <p>{card.balance === 0 ? t("Thu ngân có thể quét mã bên dưới để tra cứu thẻ.") : t("Đưa mã cho thu ngân. Số dư còn lại dùng được cho lần mua sau.")}</p>
          </div>
          <div className="gift-back-strip">
            <b className="gift-back-value"><span className="visually-hidden">{t("Mệnh giá")} </span>{denomination}</b>
            <div className="gift-back-print">
              <p className="gift-back-serial"><span>{t("Sê-ri")}</span> <code>{card.id}</code></p>
              {children}
            </div>
          </div>
        </>}
      </div>
    </div>
  </div>;
}

export function GiftCardDeck({ cards, accountId, refreshWallet, busy, onPay }: {
  cards: GiftCard[]; accountId: string; refreshWallet: () => void; busy?: boolean; onPay?: (card: GiftCard) => void;
}) {
  const { t, formatMoney } = useLanguage();
  const [view, setView] = useState<{ id: string; back: boolean } | null>(null);
  const lastTap = useRef<{ id: string; time: number; x: number; y: number } | null>(null);
  const openTimer = useRef<number | undefined>(undefined);
  const hintId = useId();
  useEffect(() => () => window.clearTimeout(openTimer.current), []);

  const current = cards.find((card) => card.id === view?.id) ?? cards[0];
  if (!current) return null;
  const currentId = current.id;
  const back = view?.id === currentId && view.back;
  const stack = [...cards.filter((card) => card.id !== currentId).reverse(), current];

  function show(id: string, showBack: boolean) {
    window.clearTimeout(openTimer.current);
    lastTap.current = null;
    setView({ id, back: showBack });
  }

  function press(event: MouseEvent<HTMLButtonElement>, id: string) {
    window.clearTimeout(openTimer.current);
    const previous = lastTap.current;
    const double = previous?.id === id && (event.detail === 2 || (
      event.timeStamp - previous.time <= doubleTapMs &&
      Math.hypot(event.clientX - previous.x, event.clientY - previous.y) <= 24
    ));
    if (event.detail === 0 || double) {
      show(id, id === currentId ? !back : Boolean(double));
      return;
    }
    lastTap.current = { id, time: event.timeStamp, x: event.clientX, y: event.clientY };
    // Keep the exposed card under the finger until a second tap can land.
    if (id !== currentId) openTimer.current = window.setTimeout(() => show(id, false), doubleTapMs);
  }

  return <div className="gift-deck">
    <div className="gift-stack">
      {stack.map((card) => <GiftPass key={card.id} card={card} compact={card.id !== currentId} back={card.id === currentId && back}
        hintId={hintId} onPress={(event) => press(event, card.id)}>
        {card.id === currentId && back && <GiftBarcodeBack card={card} accountId={accountId} refreshWallet={refreshWallet} />}
      </GiftPass>)}
    </div>
    <p className="gift-deck-balance" role="status">
      <span>{t("Số dư còn lại")} <strong>{formatMoney(current.balance)}</strong></span>
      <span className="gift-pass-serial"><span className="visually-hidden">{t("Thẻ kết thúc bằng")} </span>•••• {currentId.slice(-4)}</span>
    </p>
    <p className="gift-deck-hint" id={hintId}>{cards.length > 1 ? t("Chạm để chọn thẻ. Chạm đúp để lật.") : t("Chạm đúp vào thẻ để lật.")}</p>
    <div className="gift-deck-actions">
      <button type="button" className={back ? "button button-outline" : "button button-primary"} aria-pressed={back} onClick={() => show(currentId, !back)}>
        <FlipHorizontal2 size={18} aria-hidden="true" /> {back ? t("Mặt trước") : t("Xem mã vạch")}
      </button>
      {current.balance > 0 && onPay && <button className="button button-outline" type="button"
        disabled={busy} onClick={() => onPay(current)}><QrCode size={18} aria-hidden="true" /> {t("Mã QR")}</button>}
    </div>
  </div>;
}
