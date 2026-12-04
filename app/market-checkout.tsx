"use client";

import { CircleCheck, CreditCard, Star, Store, Ticket, Truck } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
  DELIVERY_FEE, demoContact, formatMoney, formatNumber, FREE_DELIVERY_MINIMUM, getCheckoutQuote, getQuote,
  type Cart, type CheckoutValues, type Contact, type Delivery, type MarketSnapshot,
} from "../lib/market";
import { EmptyState, ProductArt, Quantity, Totals } from "./market-ui";

export function CartContents({ cart, onQuantity, onCheckout, onBrowse }: {
  cart: Cart; onQuantity: (id: string, value: number) => void; onCheckout: () => void; onBrowse: () => void;
}) {
  const quote = getQuote(cart, "pickup", "", 0);
  return quote.lines.length ? (
    <>
      <div className="cart-scroll">
        <ul className="cart-lines">
          {quote.lines.map((line) => (
            <li className="cart-line" key={line.id}>
              <ProductArt photo={line.photo} />
              <div><h3>{line.name}</h3><p>{line.unit}</p><Quantity name={line.name} value={line.quantity} onChange={(value) => onQuantity(line.id, value)} /></div>
              <strong>{formatMoney(line.price * line.quantity)}</strong>
            </li>
          ))}
        </ul>
      </div>
      <div className="cart-summary">
        <div><span>Tạm tính</span><strong>{formatMoney(quote.subtotal)}</strong></div>
        <p>Ưu đãi và phí giao hàng được tính ở bước đặt hàng.</p>
        <button className="button button-primary" type="button" onClick={onCheckout}>Tiến hành đặt hàng</button>
      </div>
    </>
  ) : (
    <EmptyState title="Giỏ hàng đang trống" detail="Thêm sản phẩm bạn muốn mua vào giỏ hàng." action={<button className="button button-primary" type="button" onClick={onBrowse}>Mua sắm ngay</button>} />
  );
}

export function Checkout({ snapshot, cart, selectedCode, onCode, onCart, onAccount, onOrder, pending, error }: {
  snapshot: MarketSnapshot; cart: Cart; selectedCode: string; onCode: (code: string) => void;
  onCart: () => void; onAccount: () => void; onOrder: (values: CheckoutValues) => void; pending: boolean; error: string;
}) {
  const [delivery, setDelivery] = useState<Delivery>(selectedCode === "FREESHIP" ? "delivery" : "pickup");
  const [contact, setContact] = useState<Contact>(snapshot.demo ? demoContact : {
    name: snapshot.member?.name === "Thành viên ANZ" ? "" : snapshot.member?.name ?? "", phone: "", address: "", note: "",
  });
  const [codeEntry, setCodeEntry] = useState(selectedCode);
  const [codeError, setCodeError] = useState("");
  const [autoApply, setAutoApply] = useState(true);
  const quote = getCheckoutQuote(cart, delivery, selectedCode, snapshot.points, autoApply ? snapshot.activatedOffers : []);
  const automatic = !selectedCode && !!quote.code;

  function applyCode() {
    const candidate = getQuote(cart, delivery, codeEntry, snapshot.points);
    setCodeError(candidate.offerError);
    if (!candidate.offerError) {
      onCode(candidate.code);
      setCodeEntry(candidate.code);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!snapshot.member) {
      onAccount();
      return;
    }
    if (pending || quote.offerError) return;
    onOrder({ delivery, contact, code: selectedCode, autoApply, expectedCode: quote.code, expectedTotal: quote.total });
  }

  function changeContact(key: keyof Contact, value: string) {
    setContact((current) => ({ ...current, [key]: value }));
  }

  if (!quote.lines.length) return <section className="page-section"><EmptyState title="Giỏ hàng đang trống" detail="Thêm sản phẩm trước khi đặt hàng." action={<a className="button button-primary" href="#cua-hang">Về cửa hàng</a>} /></section>;

  return (
    <section className="page-section">
      <div className="section-heading"><div><h1>Đặt hàng</h1><p>Chọn cách nhận hàng và kiểm tra lại đơn của bạn.</p></div><button className="text-button underlined" onClick={onCart}>Sửa giỏ hàng</button></div>
      <form className="checkout-layout" onSubmit={submit}>
        <div className="checkout-details">
          <fieldset className="panel checkout-panel" disabled={pending}>
            <legend>Cách nhận hàng</legend>
            <div className="delivery-choices">
              <label className="delivery-choice"><input type="radio" name="delivery" checked={delivery === "pickup"} onChange={() => { setDelivery("pickup"); setCodeError(""); }} /><Store size={23} /><span><b>Nhận tại cửa hàng</b><small>Miễn phí</small></span></label>
              <label className="delivery-choice"><input type="radio" name="delivery" checked={delivery === "delivery"} onChange={() => { setDelivery("delivery"); setCodeError(""); }} /><Truck size={23} /><span><b>Giao tận nơi</b><small>Phí từ {formatMoney(DELIVERY_FEE)}. Miễn phí từ {formatMoney(FREE_DELIVERY_MINIMUM)}.</small></span></label>
            </div>
          </fieldset>
          <fieldset className="panel checkout-panel" disabled={pending}>
            <legend>Thông tin nhận hàng</legend>
            {snapshot.demo && <p className="demo-explainer">Đơn thử dùng thông tin mẫu.</p>}
            <div className="form-grid">
              <label>Họ và tên<input name="name" autoComplete="name" required maxLength={100} readOnly={snapshot.demo} value={contact.name} onChange={(event) => changeContact("name", event.target.value)} /></label>
              <label>Số điện thoại<input name="phone" type="tel" autoComplete="tel" required maxLength={32} readOnly={snapshot.demo} value={contact.phone} onChange={(event) => changeContact("phone", event.target.value)} /></label>
              {delivery === "delivery" && <label className="full-field">Địa chỉ giao hàng<input name="address" autoComplete="street-address" required maxLength={250} readOnly={snapshot.demo} value={contact.address} onChange={(event) => changeContact("address", event.target.value)} /></label>}
              {!snapshot.demo && <label className="full-field">Ghi chú <span>(không bắt buộc)</span><textarea name="note" maxLength={400} rows={3} value={contact.note} onChange={(event) => changeContact("note", event.target.value)} /></label>}
            </div>
          </fieldset>
          <div className="panel payment-panel"><CreditCard size={22} /><div><h2>Thanh toán khi nhận hàng</h2><p>Gửi đơn và thanh toán khi bạn nhận hàng.</p></div></div>
        </div>
        <div className="panel checkout-summary">
          <h2>Đơn hàng của bạn</h2>
          <ul className="receipt-lines">
            {quote.lines.map((line) => <li key={line.id}><span>{line.quantity} × {line.name}</span><b>{formatMoney(line.price * line.quantity)}</b></li>)}
          </ul>
          <label className="coupon-label" htmlFor="offer-code"><Ticket size={17} /> Mã ưu đãi</label>
          <div className="coupon-field">
            <input id="offer-code" value={codeEntry} maxLength={30} onChange={(event) => { setCodeEntry(event.target.value); setCodeError(""); }} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); applyCode(); } }} placeholder="Nhập mã" />
            <button type="button" className="button button-outline" disabled={pending} onClick={applyCode}>Áp dụng</button>
          </div>
          {(quote.code || selectedCode) && <div className="coupon-status">
            <span>{quote.code ? <CircleCheck size={16} /> : <Ticket size={16} />}{automatic ? "Tự áp dụng " + quote.code : quote.code ? "Đã áp dụng " + quote.code : selectedCode}</span>
            <button type="button" className="text-button underlined" disabled={pending} onClick={() => {
              onCode("");
              setCodeEntry("");
              setCodeError("");
              setAutoApply(false);
            }}>Bỏ mã</button>
          </div>}
          {!autoApply && !selectedCode && snapshot.activatedOffers.length > 0 && <button type="button" className="text-button underlined auto-coupon-toggle" disabled={pending} onClick={() => { setCodeError(""); setAutoApply(true); }}>Dùng phiếu đã kích hoạt</button>}
          {autoApply && !quote.code && !selectedCode && snapshot.activatedOffers.length > 0 && <p className="coupon-hint">Phiếu đã kích hoạt sẽ áp dụng khi đơn đủ điều kiện.</p>}
          {(codeError || quote.offerError) && <p className="field-error" role="status">{codeError || quote.offerError}</p>}
          <Totals quote={quote} showDelivery={delivery === "delivery"} />
          {snapshot.member && <div className="points-note"><Star size={18} /> +{formatNumber(quote.points)} điểm khi đơn hoàn tất</div>}
          {error && <p className="field-error" role="alert">{error}</p>}
          {snapshot.member ? (
            <button type="submit" className="button button-primary order-button" disabled={pending || !!quote.offerError}>{pending ? "Đang gửi đơn…" : snapshot.demo ? "Đặt đơn thử" : "Xác nhận đặt hàng"}</button>
          ) : <button type="button" className="button button-primary order-button" onClick={onAccount}>Đăng nhập để đặt hàng</button>}
        </div>
      </form>
    </section>
  );
}
