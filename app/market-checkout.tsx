"use client";

import { Check, CircleCheck, CreditCard, FlaskConical, LogIn, MapPin, Pencil, ReceiptText, ShoppingBasket, Star, Store, Ticket, Trash2, Truck, UserRound } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  formatMoney, formatNumber, FREE_DELIVERY_MINIMUM, getQuote,
  type Cart, type CheckoutValues, type Contact, type Delivery, type MarketSnapshot, type Quote,
} from "../lib/market";
import { contactErrors, contactFields, contactLimits, formatDeliveryAddress, type ContactErrors } from "../lib/checkout-contact";
import { hasSharedProductName } from "../lib/market-search";
import { EmptyState, ProductArt, Quantity, Totals } from "./market-ui";

const steps = [
  { href: "#thanh-toan", label: "Giỏ hàng", title: "Giỏ hàng của bạn" },
  { href: "#thanh-toan/thong-tin", label: "Nhận hàng", title: "Thông tin nhận hàng" },
  { href: "#thanh-toan/xac-nhan", label: "Xác nhận", title: "Kiểm tra đơn hàng" },
] as const;

const methods = {
  pickup: { label: "Nhận tại cửa hàng", Icon: Store },
  delivery: { label: "Giao tận nơi", Icon: Truck },
};

export const checkoutContactKey = "anz-market-contact-draft";

function readContactDraft(memberId: string | null, demo: boolean): Partial<Contact> {
  const draft: Partial<Contact> = {};
  try {
    const saved = JSON.parse(sessionStorage.getItem(checkoutContactKey) ?? "null");
    // Older drafts belonged to signed-in customers in live mode.
    if (saved && (saved.demo ?? false) === demo && (saved.memberId === memberId || saved.memberId === null)) {
      for (const field of contactFields) {
        if (typeof saved.contact?.[field] === "string") draft[field] = saved.contact[field];
      }
    }
  } catch { /* The form also works without session storage. */ }
  return draft;
}

function CartProducts({ quote, count, onQuantity }: {
  quote: Quote; count: number; onQuantity: (id: string, value: number) => void;
}) {
  const [removed, setRemoved] = useState<{ line: Quote["lines"][number]; index: number } | null>(null);
  const undo = useRef<HTMLButtonElement>(null);

  useEffect(() => { if (removed) undo.current?.focus({ preventScroll: true }); }, [removed]);

  const rows = quote.lines.map((line, index) => {
    const name = hasSharedProductName(line) ? line.name + " · " + line.id : line.name;
    function change(value: number) {
      if (value === 0) setRemoved({ line, index });
      onQuantity(line.id, value);
    }
    return (
      <li className="cart-line" key={line.id}>
        <ProductArt photo={line.photo} />
        <div className="cart-copy"><h3>{name}</h3><p>{line.unit === "1 đơn vị" ? "Đơn giá " + formatMoney(line.price) : formatMoney(line.price) + " / " + line.unit}</p></div>
        <Quantity name={name} value={line.quantity} onChange={change} />
        <strong className="cart-line-total"><span className="visually-hidden">Thành tiền </span>{formatMoney(line.price * line.quantity)}</strong>
        <button id={"remove-" + line.id} type="button" className="icon-button cart-remove" aria-label={"Xóa " + name} onClick={() => change(0)}>
          <Trash2 size={17} aria-hidden="true" />
        </button>
      </li>
    );
  });

  if (removed && !quote.lines.some(line => line.id === removed.line.id)) {
    const { line, index } = removed;
    rows.splice(index, 0, (
      <li className="cart-undo" key="undo">
        <span role="status">Đã xóa {line.name}.</span>
        <button ref={undo} type="button" className="text-button underlined" onClick={() => {
          onQuantity(line.id, line.quantity);
          setRemoved(null);
          requestAnimationFrame(() => document.getElementById("remove-" + line.id)?.focus({ preventScroll: true }));
        }}>Hoàn tác</button>
      </li>
    ));
  }

  return (
    <section className="checkout-card cart-products" aria-label="Sản phẩm trong giỏ">
      {count > 0 && <div className="checkout-card-head">
        <h2><ShoppingBasket size={21} aria-hidden="true" /> Sản phẩm <span className="item-count">{formatNumber(count)}</span></h2>
        <a className="checkout-edit" href="#cua-hang">Mua thêm</a>
      </div>}
      {rows.length > 0 && <ul className="cart-product-list">{rows}</ul>}
      {!count && <EmptyState title="Giỏ hàng đang trống" detail="Chọn sản phẩm tại cửa hàng để bắt đầu đơn của bạn."
        action={<a className="button button-primary" href="#cua-hang">Khám phá cửa hàng</a>} />}
    </section>
  );
}

function ReviewProducts({ quote, count, pending }: { quote: Quote; count: number; pending: boolean }) {
  return (
    <section className="checkout-card">
      <div className="checkout-card-head">
        <h2><ShoppingBasket size={21} aria-hidden="true" /> Sản phẩm <span className="item-count">{formatNumber(count)}</span></h2>
        <a className="checkout-edit" href={pending ? undefined : steps[0].href} aria-disabled={pending || undefined} aria-label="Sửa giỏ hàng">Sửa giỏ</a>
      </div>
      <ul className="review-products">
        {quote.lines.map(line => <li key={line.id}>
          <ProductArt photo={line.photo} />
          <div><h3>{line.name}{hasSharedProductName(line) && " · " + line.id}</h3><p>{line.quantity} × {formatMoney(line.price)}</p></div>
          <strong>{formatMoney(line.quantity * line.price)}</strong>
        </li>)}
      </ul>
    </section>
  );
}

function DeliveryChoices({ delivery, fee, onChange, pending }: {
  delivery: Delivery; fee: number; onChange: (value: Delivery) => void; pending: boolean;
}) {
  return (
    <fieldset className="checkout-card delivery-panel" disabled={pending}>
      <legend className="visually-hidden">Cách nhận hàng</legend>
      <h2 aria-hidden="true">Cách nhận hàng</h2>
      <div className="delivery-choices">
        {(["pickup", "delivery"] as const).map(value => {
          const { label, Icon } = methods[value];
          return <label className="delivery-choice" key={value}>
            <span className="delivery-symbol"><Icon size={22} aria-hidden="true" /></span>
            <input type="radio" name="delivery" value={value} checked={value === delivery} onChange={() => onChange(value)} />
            <strong>{label}</strong>
            <span className="delivery-price">{value === "pickup" || fee === 0 ? "Miễn phí" : formatMoney(fee)}</span>
            <small>{value === "pickup" ? "Thanh toán tại quầy khi lấy đơn." : fee === 0 ? "Thanh toán khi nhận hàng." : "Miễn phí từ " + formatMoney(FREE_DELIVERY_MINIMUM) + "."}</small>
          </label>;
        })}
      </div>
    </fieldset>
  );
}

function Recipient({ contact, delivery, errors, onChange }: {
  contact: Contact; delivery: Delivery; errors: ContactErrors;
  onChange: (field: keyof Contact, value: string) => void;
}) {
  function input(field: Exclude<keyof Contact, "note">, label: string, autoComplete: string, type = "text") {
    const error = errors[field];
    return <div className={field === "email" || field === "address" ? "full-field" : undefined}>
      <label htmlFor={"checkout-" + field}>{label}</label>
      <input id={"checkout-" + field} name={field} type={type} autoComplete={autoComplete}
        inputMode={field === "postalCode" ? "numeric" : undefined} autoCapitalize={type === "email" ? "none" : undefined}
        spellCheck={type === "email" ? false : undefined} maxLength={contactLimits[field]} required
        value={contact[field]} onChange={event => onChange(field, event.target.value)}
        aria-invalid={error ? true : undefined} aria-describedby={error ? "error-" + field : undefined} />
      {error && <p id={"error-" + field} className="field-error">{error}</p>}
    </div>;
  }
  return <>
    <section className="checkout-card recipient-card" aria-labelledby="checkout-personal-title">
      <h2 id="checkout-personal-title"><UserRound size={20} aria-hidden="true" /> Thông tin cá nhân</h2>
      <div className="form-grid">
        {input("name", "Họ tên người nhận", "shipping name")}
        {input("phone", "Số điện thoại", "shipping tel", "tel")}
        {input("email", "Email liên hệ", "shipping email", "email")}
      </div>
    </section>
    {delivery === "delivery" && <section className="checkout-card recipient-card" aria-labelledby="checkout-address-title">
      <h2 id="checkout-address-title"><MapPin size={20} aria-hidden="true" /> Địa chỉ giao hàng</h2>
      <div className="form-grid">
        {input("postalCode", "Mã vùng (mã bưu chính)", "shipping postal-code")}
        {input("city", "Thành phố", "shipping address-level2")}
        {input("address", "Tên đường và số nhà", "shipping address-line1")}
      </div>
    </section>}
    <div className="checkout-card recipient-card form-grid">
      <div className="full-field">
        <label htmlFor="checkout-note">Ghi chú đơn hàng <span>(không bắt buộc)</span></label>
        <textarea id="checkout-note" name="note" rows={2} maxLength={contactLimits.note} value={contact.note} onChange={event => onChange("note", event.target.value)}
          aria-invalid={errors.note ? true : undefined} aria-describedby={errors.note ? "error-note" : undefined} />
        {errors.note && <p id="error-note" className="field-error">{errors.note}</p>}
      </div>
    </div>
  </>;
}

export function Checkout({
  snapshot, cart, path, selectedCode, onChooseCode, onRemoveCode, delivery, onDelivery, onQuantity, signIn, onOrder, pending, error,
}: {
  snapshot: MarketSnapshot; cart: Cart; path: string; selectedCode: string; onChooseCode: () => void; onRemoveCode: () => void;
  delivery: Delivery; onDelivery: (value: Delivery) => void; onQuantity: (id: string, value: number) => void;
  signIn: string; onOrder: (values: CheckoutValues) => void; pending: boolean; error: string;
}) {
  const { member, demo } = snapshot;
  const memberId = member?.id ?? null;
  const [draft, setDraft] = useState(() => readContactDraft(memberId, demo));
  const profileName = (!demo || member?.registered) && member?.name !== "Thành viên ANZ" ? member?.name : "";
  const contact: Contact = {
    name: draft.name ?? profileName ?? "",
    phone: draft.phone ?? member?.phone ?? "",
    email: draft.email ?? member?.email ?? "",
    postalCode: delivery === "delivery" ? draft.postalCode ?? "" : "",
    city: delivery === "delivery" ? draft.city ?? "" : "",
    address: delivery === "delivery" ? draft.address ?? "" : "",
    note: draft.note ?? "",
  };
  const [tried, setTried] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const couponButton = useRef<HTMLButtonElement>(null);
  const quote = useMemo(() => getQuote(cart, delivery, selectedCode, snapshot.points), [cart, delivery, selectedCode, snapshot.points]);
  const count = quote.lines.reduce((sum, line) => sum + line.quantity, 0);
  const { label: methodLabel, Icon: MethodIcon } = methods[delivery];
  const errors = contactErrors(contact, delivery);
  const missing = contactFields.find(field => errors[field]);
  const needsDetails = path === steps[2].href && count > 0 && (!snapshot.member || !!missing);
  const step = !count ? 0 : needsDetails ? 1 : Math.max(0, steps.findIndex(item => item.href === path));
  const isCart = step === 0;
  const isDelivery = step === 1;
  const isReview = step === 2;

  useEffect(() => {
    if (needsDetails) window.location.replace(steps[1].href);
  }, [needsDetails]);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [step]);

  useEffect(() => {
    if (!Object.keys(draft).length) return;
    try { sessionStorage.setItem(checkoutContactKey, JSON.stringify({ memberId, demo, contact: draft })); }
    catch { /* Keep the draft in memory if storage is unavailable. */ }
  }, [memberId, demo, draft]);

  function changeContact(field: keyof Contact, value: string) {
    setDraft(current => ({ ...current, [field]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !count) return;
    if (isCart) {
      window.location.hash = steps[1].href;
      return;
    }
    if (!snapshot.member) return;
    if (missing) {
      setTried(true);
      const input = event.currentTarget.elements.namedItem(missing);
      if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) input.focus();
      return;
    }
    if (quote.offerError) {
      couponButton.current?.focus();
      return;
    }
    if (isDelivery) {
      window.location.hash = steps[2].href;
      return;
    }
    onOrder({ delivery, contact, code: selectedCode, expectedCode: quote.code, expectedTotal: quote.total });
  }

  return (
    <section className="checkout-page" aria-labelledby="checkout-title">
      <header className="checkout-top">
        {count > 0 && <nav aria-label="Các bước đặt hàng">
          <ol className="checkout-steps">
            {steps.map(({ href, label }, index) => {
              const done = index < step;
              const content = <><span className="checkout-mark" aria-hidden="true">{done ? <Check size={15} strokeWidth={3} /> : index + 1}</span>{label}</>;
              return <li key={href} data-done={done} aria-current={index === step ? "step" : undefined}>
                {done && !pending ? <a href={href} aria-label={"Quay lại bước " + label}>{content}</a> : <span>{content}</span>}
              </li>;
            })}
          </ol>
        </nav>}
        <div className="checkout-title-row">
          <h1 id="checkout-title" ref={heading} tabIndex={-1}>{steps[step].title}</h1>
          {snapshot.demo && count > 0 && <span className="checkout-demo"><FlaskConical size={14} aria-hidden="true" /> Đơn thử</span>}
        </div>
      </header>
      <form className={"checkout-layout" + (count ? "" : " checkout-empty")} onSubmit={submit} noValidate>
        <div className="checkout-details">
          {isCart && <CartProducts quote={quote} count={count} onQuantity={onQuantity} />}
          {isDelivery && <>
            <DeliveryChoices delivery={delivery} onChange={onDelivery} pending={pending}
              fee={delivery === "delivery" ? quote.deliveryFee : getQuote(cart, "delivery", selectedCode, snapshot.points).deliveryFee} />
            <Recipient contact={contact} delivery={delivery} errors={tried ? errors : {}} onChange={changeContact} />
            {!snapshot.member && <section className="checkout-card checkout-signin"><LogIn size={23} aria-hidden="true" /><div>
              <h2>Đăng nhập để tiếp tục</h2><p>Bạn có thể theo dõi đơn và nhận điểm trong tài khoản ANZ.</p>
            </div></section>}
          </>}
          {isReview && <>
            <section className="checkout-card">
              <div className="checkout-card-head">
                <h2><MethodIcon size={21} aria-hidden="true" /> {methodLabel}</h2>
                <a className="checkout-edit" href={pending ? undefined : steps[1].href} aria-disabled={pending || undefined} aria-label="Sửa thông tin nhận hàng"><Pencil size={15} aria-hidden="true" /> Sửa</a>
              </div>
              <div className="recipient-copy">
                <h3>Thông tin cá nhân</h3>
                <p><strong>{contact.name}</strong></p><p>{contact.phone}</p><p>{contact.email}</p>
              </div>
              {delivery === "delivery" && <div className="recipient-copy">
                <h3>Địa chỉ giao hàng</h3><p>{formatDeliveryAddress(contact)}</p>
              </div>}
              {contact.note.trim() && <p className="review-note">Ghi chú · {contact.note}</p>}
              <div className="review-payment"><CreditCard size={19} aria-hidden="true" /> {delivery === "pickup" ? "Thanh toán tại cửa hàng khi lấy đơn" : "Thanh toán khi nhận hàng"}</div>
            </section>
            <ReviewProducts quote={quote} count={count} pending={pending} />
          </>}
        </div>
        {count > 0 && <aside className="checkout-summary" aria-labelledby="checkout-receipt-title">
          <div className="checkout-receipt">
            <h2 id="checkout-receipt-title"><ReceiptText size={22} aria-hidden="true" />{isCart ? "Tóm tắt giỏ hàng" : "Chi tiết thanh toán"}</h2>
            <div className="checkout-receipt-body">
              {isCart ? <>
                <div className="cart-estimate"><span>Tạm tính <small>({formatNumber(count)} sản phẩm)</small></span><strong>{formatMoney(quote.subtotal)}</strong></div>
                {selectedCode && <p className="cart-reserved-code"><Ticket size={16} aria-hidden="true" /> Mã đã chọn · {selectedCode}</p>}
                <p className="cart-estimate-note">Phí giao hàng và ưu đãi được tính khi bạn chọn cách nhận hàng.</p>
              </> : <>
                <div className="checkout-voucher">
                  <button type="button" aria-haspopup="dialog" className="voucher-button" ref={couponButton} disabled={pending}
                    aria-describedby={quote.offerError ? "checkout-coupon-error" : undefined} onClick={onChooseCode}>
                    <Ticket size={20} aria-hidden="true" /><span>{selectedCode ? "Đổi mã ưu đãi" : "Chọn mã ưu đãi"}</span>
                  </button>
                  {selectedCode && <div className="coupon-status"><span role="status">
                    {quote.code && <CircleCheck size={16} aria-hidden="true" />}{quote.code ? "Đã áp dụng " : "Đã chọn "}{selectedCode}</span>
                    <button className="text-button underlined" type="button" disabled={pending} onClick={() => {
                      onRemoveCode(); couponButton.current?.focus();
                    }}>Bỏ mã</button></div>}
                  {quote.offerError && <p className="field-error" id="checkout-coupon-error" role="status">{quote.offerError}</p>}
                </div>
                <Totals quote={quote} showDelivery={delivery === "delivery"} />
                {snapshot.member && <p className="checkout-points"><Star size={17} aria-hidden="true" /><span><b>+{formatNumber(quote.points)} điểm</b> khi đơn hoàn tất</span></p>}
              </>}
              <div className="checkout-actions">
                {error && <p className="field-error" role="alert">{error}</p>}
                <div className="checkout-action-row">
                  <div className="checkout-action-total"><span>{isCart ? "Tạm tính" : "Tổng cộng"}</span><strong>{formatMoney(isCart ? quote.subtotal : quote.total)}</strong></div>
                  {isDelivery && !snapshot.member
                    ? <a className="button button-primary" href={signIn} target="_top">Đăng nhập để tiếp tục</a>
                    : <button className="button button-primary" type="submit" disabled={pending}>
                        {isCart ? "Chọn cách nhận hàng" : isDelivery ? "Kiểm tra đơn hàng" : pending ? "Đang gửi đơn…" : snapshot.demo ? "Đặt đơn thử" : "Xác nhận đặt hàng"}
                      </button>}
                </div>
              </div>
            </div>
          </div>
        </aside>}
      </form>
    </section>
  );
}
