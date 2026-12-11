"use client";

import { FlipHorizontal2, Gift, QrCode } from "lucide-react";
import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { GIFT_PROGRAM_VALUES, type GiftCard } from "../lib/gift-wallet";
import { formatDate, formatMoney } from "../lib/market";

const doubleTapMs = 360;

function GiftPass({ card, value, compact, back, onPress, hintId }: {
  card?: GiftCard; value: number; compact: boolean; back: boolean;
  onPress: (event: MouseEvent<HTMLButtonElement>) => void; hintId: string;
}) {
  const amount = formatMoney(card?.balance ?? value);
  const serial = card ? "•••• " + card.id.slice(-4) : "Thẻ mẫu";
  const artwork = GIFT_PROGRAM_VALUES.includes(value);

  return <button type="button" className="gift-pass" data-value={value} data-compact={compact || undefined}
    data-back={back || undefined} aria-describedby={hintId} onClick={onPress}>
    <span className="gift-pass-rotor">
      <span className="gift-pass-face gift-pass-front" aria-hidden={back}>
        {artwork && <img className="gift-pass-ribbon" src={"/market/gift-cards/" + value + ".webp"} alt="" />}
        <span className="gift-pass-brand">
          <img src="/market/anz-logo-mobile.svg" width={42} height={30} alt="" />
          <strong>ANZ MARKET</strong>
          {compact && <><span className="gift-peek-serial">{serial}</span><b className="gift-peek-balance"><span className="visually-hidden">Số dư </span>{amount}</b></>}
        </span>
        {!compact && <>
          <span className="gift-pass-amount"><span>{card ? "Số dư thẻ" : "Số dư khi phát hành"}</span><b>{amount}</b></span>
          <span className="gift-pass-serial">{serial}</span>
        </>}
        {compact && <span className="visually-hidden">Mở thẻ</span>}
      </span>
      <span className="gift-pass-face gift-pass-back" aria-hidden={!back}>
        <span className="gift-pass-title"><Gift size={20} aria-hidden="true" />{card ? "Chi tiết thẻ" : "Chi tiết thẻ mẫu"}</span>
        <span className="gift-pass-details">
          <span><span>Mệnh giá ban đầu</span><b>{formatMoney(value)}</b></span>
          {card ? <>
            <span><span>Ngày mua</span><b>{formatDate(new Date(card.issuedAt).toISOString())}</b></span>
            <span><span>Số dư còn lại</span><b>{amount}</b></span>
          </> : <span><span>Sử dụng tại</span><b>Quầy ANZ MARKET</b></span>}
        </span>
        <span className="gift-pass-serial">{serial}</span>
      </span>
    </span>
    {!compact && <span className="visually-hidden">{back ? "Xem mặt trước" : "Xem mặt sau"}</span>}
  </button>;
}

export function GiftCardDeck({ cards, previewValue, busy, onPay }: {
  cards: GiftCard[]; previewValue?: number; busy?: boolean; onPay?: (card: GiftCard) => void;
}) {
  const [view, setView] = useState<{ id: string; back: boolean } | null>(null);
  const lastTap = useRef<{ id: string; time: number; x: number; y: number } | null>(null);
  const openTimer = useRef<number | undefined>(undefined);
  const hintId = useId();
  const current = cards.find((card) => card.id === view?.id) ?? cards[0];
  const currentId = current?.id ?? "preview-" + previewValue;
  const back = view?.id === currentId && view.back;
  const stack = current ? [...cards.filter((card) => card.id !== current.id).reverse(), current] : [undefined];

  useEffect(() => () => window.clearTimeout(openTimer.current), []);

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

  if (!current && previewValue === undefined) return null;
  return <div className="gift-deck">
    <div className="gift-stack">
      {stack.map((card) => {
        const value = card?.faceValue ?? previewValue!;
        const id = card?.id ?? currentId;
        return <GiftPass key={id} card={card} value={value} compact={id !== currentId} back={id === currentId && back}
          hintId={hintId} onPress={(event) => press(event, id)} />;
      })}
    </div>
    <p className="gift-deck-hint" id={hintId}>{cards.length > 1 ? "Chạm để chọn thẻ. Chạm đúp để lật." : "Chạm đúp vào thẻ để lật."}</p>
    <div className="gift-deck-actions">
      <button type="button" className="button button-outline" aria-pressed={back} onClick={() => show(currentId, !back)}>
        <FlipHorizontal2 size={18} aria-hidden="true" /> Lật thẻ
      </button>
      {current && current.balance > 0 && onPay && <button className="button button-primary" type="button"
        disabled={busy} onClick={() => onPay(current)}><QrCode size={18} aria-hidden="true" /> Thanh toán</button>}
    </div>
  </div>;
}
