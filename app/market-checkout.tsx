"use client";

import { Check, CircleCheck, CreditCard, LockKeyhole, LogIn, Star, Store, Ticket, Trash2, Truck } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  DELIVERY_FEE, demoContact, formatMoney, formatNumber, FREE_DELIVERY_MINIMUM, getQuote, offers,
  type Cart, type CheckoutValues, type Contact, type Delivery, type MarketSnapshot, type Quote,
} from "../lib/market";
import { EmptyState, ProductArt, Quantity, Totals } from "./market-ui";

export function CartContents({ quote, onQuantity, onCheckout, onBrowse }: {
  quote: Quote; onQuantity: (id: string, value: number) => void; onCheckout: () => void; onBrowse: () => void;
}) {
  const itemCount = quote.lines.reduce((sum, line) => sum + line.quantity, 0);
  return quote.lines.length ? (
    <>
      <div className="cart-scroll">
        <ul className="cart-lines">
          {quote.lines.map((line) => (
            <li className="cart-line" key={line.id}>
              <ProductArt photo={line.photo} />
              <div className="cart-item-copy">
                <h3>{line.name}</h3>
                <p>{formatMoney(line.price)} / {line.unit}</p>
              </div>
              <button type="button" className="icon-button cart-item-remove" aria-label={"Xóa " + line.name} onClick={() => onQuantity(line.id, 0)}>
                <Trash2 size={17} aria-hidden="true" />
              </button>
              <div className="cart-item-controls">
                <Quantity name={line.name} value={line.quantity} onChange={(value) => onQuantity(line.id, value)} />
                <strong>{formatMoney(line.price * line.quantity)}</strong>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="cart-summary">
        <div><span>Tạm tính · {formatNumber(itemCount)} sản phẩm</span><strong>{formatMoney(quote.subtotal)}</strong></div>
        <p>Ưu đãi và phí giao hàng được tính ở bước đặt hàng.</p>
        <button className="button button-primary" type="button" onClick={onCheckout}>Tiến hành đặt hàng</button>
      </div>
    </>
  ) : (
    <EmptyState title="Giỏ hàng đang trống" detail="Thêm sản phẩm bạn muốn mua vào giỏ hàng." action={<button className="button button-primary" type="button" onClick={onBrowse}>Mua sắm ngay</button>} />
  );
}

const deliveryOptions = [
  { value: "pickup", label: "Nhận tại cửa hàng", Icon: Store },
  { value: "delivery", label: "Giao tận nơi", Icon: Truck },
] as const;

export function CheckoutOfferPicker({ cart, delivery, points, selectedCode, onSelect }: {
  cart: Cart; delivery: Delivery; points: number; selectedCode: string; onSelect: (code: string) => void;
}) {
  const [entry, setEntry] = useState("");
  const [error, setError] = useState("");
  const choices = offers.map(offer => ({
    offer, reason: getQuote(cart, delivery, offer.code, points).offerError,
  })).sort((a, b) => Number(Boolean(a.reason)) - Number(Boolean(b.reason)));

  function applyEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const candidate = getQuote(cart, delivery, entry, points);
    if (candidate.offerError) setError(candidate.offerError);
    else if (candidate.code) onSelect(candidate.code);
  }

  return (
    <div className="offer-picker">
      <ul className="offer-choices">
        {choices.map(({ offer, reason }) => (
          <li key={offer.code}>
            <button type="button" className="offer-choice" disabled={!!reason}
              onClick={() => onSelect(offer.code)}>
              <span className="offer-choice-copy">
                <strong>{offer.title}</strong>
                <span className="coupon-code">{offer.code}</span>
                <span>{reason || offer.description}</span>
              </span>
              {reason ? <LockKeyhole size={18} aria-hidden="true" />
                : offer.code === selectedCode ? <span className="offer-choice-action"><Check size={16} aria-hidden="true" /> Đã chọn</span>
                : <span className="offer-choice-action">Chọn</span>}
            </button>
          </li>
        ))}
      </ul>
      <form className="offer-entry" onSubmit={applyEntry}>
        <label className="coupon-label" htmlFor="offer-code">Nhập mã ưu đãi</label>
        <div className="coupon-field">
          <input id="offer-code" value={entry} maxLength={30} autoComplete="off" autoCapitalize="characters" spellCheck={false}
            aria-invalid={error ? true : undefined} aria-describedby={error ? "offer-entry-error" : undefined}
            onChange={event => { setEntry(event.target.value); setError(""); }} />
          <button type="submit" className="button button-outline" disabled={!entry.trim()}>Áp dụng</button>
        </div>
        {error && <p className="field-error" id="offer-entry-error" role="alert">{error}</p>}
      </form>
    </div>
  );
}

export function Checkout({
  snapshot, cart, delivery, onDelivery, details, onStep, selectedCode, onChooseCode, onRemoveCode, onCart, signIn, onOrder, pending, error,
}: {
  snapshot: MarketSnapshot; cart: Cart; selectedCode: string; onChooseCode: () => void; onRemoveCode: () => void;
  delivery: Delivery; onDelivery: (value: Delivery) => void; details: boolean; onStep: (details: boolean) => void;
  onCart: () => void; signIn: string; onOrder: (values: CheckoutValues) => void; pending: boolean; error: string;
}) {
  const [contact, setContact] = useState<Contact>(snapshot.demo ? demoContact : {
    name: snapshot.member?.name === "Thành viên ANZ" ? "" : snapshot.member?.name ?? "", phone: "", address: "", note: "",
  });
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(details);
  const chooseCodeButton = useRef<HTMLButtonElement>(null);
  const quote = getQuote(cart, delivery, selectedCode, snapshot.points);
  const itemCount = quote.lines.reduce((sum, line) => sum + line.quantity, 0);
  const method = deliveryOptions.find(option => option.value === delivery) ?? deliveryOptions[0];
  const deliveryPrice = quote.subtotal >= FREE_DELIVERY_MINIMUM || (delivery === "delivery" && quote.deliveryFee === 0)
    ? "Miễn phí"
    : formatMoney(DELIVERY_FEE);
  const steps = [
    { label: "Giỏ hàng", done: true, current: false, action: onCart },
    { label: "Nhận hàng", done: details, current: !details, action: details ? () => onStep(false) : undefined },
    { label: "Thông tin", done: false, current: details },
  ];

  useEffect(() => {
    if (previousStep.current !== details) {
      previousStep.current = details;
      stepHeading.current?.focus({ preventScroll: true });
    }
  }, [details]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (quote.offerError) {
      chooseCodeButton.current?.focus();
      return;
    }
    if (!details) {
      onStep(true);
      return;
    }
    if (!snapshot.member) return;
    onOrder({ delivery, contact, code: selectedCode, expectedCode: quote.code, expectedTotal: quote.total });
  }

  function changeContact(key: keyof Contact, value: string) {
    setContact((current) => ({ ...current, [key]: value }));
  }

  if (!quote.lines.length) return <section className="page-section"><EmptyState title="Giỏ hàng đang trống" detail="Thêm sản phẩm trước khi đặt hàng." action={<a className="button button-primary" href="#cua-hang">Về cửa hàng</a>} /></section>;

  return (
    <section className="page-section checkout-page">
      <nav aria-label="Các bước đặt hàng">
        <ol className="checkout-steps">
          {steps.map(({ label, done, current, action }, index) => {
            const content = <><span className="checkout-step-mark" aria-hidden="true">{done ? <Check size={15} /> : index + 1}</span><span>{label}</span></>;
            return (
              <li key={label} aria-current={current ? "step" : undefined} data-done={done}>
                {action ? <button className="checkout-step" type="button" onClick={action} disabled={pending}>{content}</button>
                  : <span className="checkout-step">{content}</span>}
              </li>
            );
          })}
        </ol>
      </nav>
      <h1 className="checkout-title" ref={stepHeading} tabIndex={-1}>{details ? "Thông tin nhận hàng" : "Nhận hàng và thanh toán"}</h1>
      {snapshot.demo && !details && <p className="demo-explainer">Bạn đang đặt đơn thử với thông tin nhận hàng mẫu.</p>}
      <form className="checkout-layout" onSubmit={submit}>
        <div className="checkout-details">
          {details ? (
            <>
              <div className="panel checkout-method">
                <span className="feature-icon"><method.Icon size={21} aria-hidden="true" /></span>
                <div><h2>{method.label}</h2><p>Thanh toán khi nhận hàng</p></div>
                <button type="button" className="text-button underlined" aria-label="Sửa cách nhận hàng" onClick={() => onStep(false)} disabled={pending}>Sửa</button>
              </div>
              {snapshot.member ? (
                <fieldset className="panel checkout-panel" disabled={pending}>
                  <legend>Thông tin liên hệ</legend>
                  {snapshot.demo && <p className="demo-explainer">Đơn thử dùng thông tin mẫu.</p>}
                  <div className="form-grid">
                    <label>Họ và tên<input name="name" autoComplete="name" required maxLength={100} readOnly={snapshot.demo} value={contact.name} onChange={(event) => changeContact("name", event.target.value)} /></label>
                    <label>Số điện thoại<input name="phone" type="tel" autoComplete="tel" required maxLength={32} readOnly={snapshot.demo} value={contact.phone} onChange={(event) => changeContact("phone", event.target.value)} /></label>
                    {delivery === "delivery" && <label className="full-field">Địa chỉ giao hàng<input name="address" autoComplete="street-address" required maxLength={250} readOnly={snapshot.demo} value={contact.address} onChange={(event) => changeContact("address", event.target.value)} /></label>}
                    {!snapshot.demo && <label className="full-field">Ghi chú <span>(không bắt buộc)</span><textarea name="note" maxLength={400} rows={3} value={contact.note} onChange={(event) => changeContact("note", event.target.value)} /></label>}
                  </div>
                </fieldset>
              ) : (
                <div className="panel checkout-method">
                  <span className="feature-icon"><LogIn size={21} aria-hidden="true" /></span>
                  <div><h2>Đăng nhập để đặt hàng</h2><p>Đơn hàng và điểm thưởng được lưu trong tài khoản ANZ.</p></div>
                </div>
              )}
            </>
          ) : (
            <>
              <fieldset className="panel checkout-panel" disabled={pending}>
                <legend>Cách nhận hàng</legend>
                <div className="delivery-choices">
                  {deliveryOptions.map(({ value, label, Icon }) => (
                    <label className="delivery-choice" key={value}>
                      <span className="feature-icon"><Icon size={21} aria-hidden="true" /></span>
                      <span><b>{label}</b><small>{value === "pickup" ? "Bạn đến cửa hàng lấy đơn." : "Miễn phí từ " + formatMoney(FREE_DELIVERY_MINIMUM) + "."}</small></span>
                      <strong>{value === "pickup" ? "Miễn phí" : deliveryPrice}</strong>
                      <input type="radio" name="delivery" value={value} checked={delivery === value} onChange={() => onDelivery(value)} />
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="panel checkout-method">
                <span className="feature-icon"><CreditCard size={21} aria-hidden="true" /></span>
                <div><h2>Thanh toán khi nhận hàng</h2><p>{delivery === "pickup" ? "Thanh toán tại cửa hàng khi lấy đơn." : "Thanh toán khi đơn được giao đến bạn."}</p></div>
              </div>
            </>
          )}
        </div>
        <aside className="checkout-summary" aria-labelledby="checkout-summary-title">
          <div className="panel checkout-receipt">
            <h2 id="checkout-summary-title">Tóm tắt đơn hàng</h2>
            <details className="checkout-items" key={details ? "details" : "method"} open={details || undefined}>
              <summary>{formatNumber(itemCount)} sản phẩm</summary>
              <ul className="receipt-lines">
                {quote.lines.map((line) => <li key={line.id}><span>{line.quantity} × {line.name}</span><b>{formatMoney(line.price * line.quantity)}</b></li>)}
              </ul>
            </details>
            <button ref={chooseCodeButton} type="button" className="button button-outline checkout-choose-code" disabled={pending}
              aria-haspopup="dialog" aria-describedby={quote.offerError ? "checkout-coupon-error" : undefined} onClick={onChooseCode}>
              <Ticket size={18} aria-hidden="true" /> {selectedCode ? "Đổi mã ưu đãi" : "Chọn mã ưu đãi"}
            </button>
            {selectedCode && <div className="coupon-status">
              <span role="status">{quote.code ? <><CircleCheck size={16} aria-hidden="true" /> Đã áp dụng {quote.code}</> : <>Đã chọn {selectedCode}</>}</span>
              <button type="button" className="text-button underlined" disabled={pending} onClick={() => { onRemoveCode(); chooseCodeButton.current?.focus(); }}>Bỏ mã</button>
            </div>}
            {quote.offerError && <p className="field-error" id="checkout-coupon-error" role="status">{quote.offerError}</p>}
            <Totals quote={quote} showDelivery={delivery === "delivery"} />
            {snapshot.member && <div className="points-note"><Star size={18} aria-hidden="true" /> +{formatNumber(quote.points)} điểm khi đơn hoàn tất</div>}
          </div>
          <div className="checkout-actions">
            {error && <p className="field-error" role="alert">{error}</p>}
            <div className="checkout-action-row">
              <div className="checkout-action-total"><span>Tổng tiền</span><strong>{formatMoney(quote.total)}</strong></div>
              {!details ? <button type="submit" className="button button-primary" disabled={pending}>Tiếp tục</button>
                : snapshot.member ? <button type="submit" className="button button-primary" disabled={pending}>{pending ? "Đang gửi đơn…" : snapshot.demo ? "Đặt đơn thử" : "Xác nhận đặt hàng"}</button>
                : <a className="button button-primary" href={signIn} target="_top">Đăng nhập để đặt hàng</a>}
            </div>
          </div>
        </aside>
      </form>
    </section>
  );
}
