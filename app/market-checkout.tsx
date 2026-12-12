"use client";

import { useLanguage } from "./language";
import { Check, CircleCheck, CreditCard, MapPin, Pencil, ReceiptText, ShoppingBasket, Star, Store, Ticket, Trash2, Truck, UserRound } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  FREE_DELIVERY_MINIMUM, getQuote,
  type Cart, type CheckoutValues, type Contact, type Delivery, type MarketSnapshot, type Quote,
} from "../lib/market";
import { contactErrors, contactFields, contactLimits, formatDeliveryAddress, type ContactErrors } from "../lib/checkout-contact";
import { checkoutDraftKey, readContactDraft, readSavedRecipient } from "../lib/checkout-storage";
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

function CartProducts({ quote, count, onQuantity }: {
  quote: Quote; count: number; onQuantity: (id: string, value: number) => void;
}) {
  const { t, formatNumber, formatMoney, productName } = useLanguage();
  const [removed, setRemoved] = useState<{ line: Quote["lines"][number]; index: number } | null>(null);
  const undo = useRef<HTMLButtonElement>(null);

  useEffect(() => { if (removed) undo.current?.focus({ preventScroll: true }); }, [removed]);

  const rows = quote.lines.map((line, index) => {
    const name = productName(line.name) + (hasSharedProductName(line) ? " · " + line.id : "");
    function change(value: number) {
      if (value === 0) setRemoved({ line, index });
      onQuantity(line.id, value);
    }
    return (
      <li className="cart-line" key={line.id}>
        <ProductArt photo={line.photo} />
        <div className="cart-copy"><h3>{name}</h3><p>{line.unit === "1 đơn vị" ? t("Đơn giá ") + formatMoney(line.price) : formatMoney(line.price) + " / " + line.unit}</p></div>
        <Quantity name={name} value={line.quantity} onChange={change} />
        <strong className="cart-line-total"><span className="visually-hidden">{t("Thành tiền")} </span>{formatMoney(line.price * line.quantity)}</strong>
        <button id={"remove-" + line.id} type="button" className="icon-button cart-remove" aria-label={t("Xóa ") + name} onClick={() => change(0)}>
          <Trash2 size={17} aria-hidden="true" />
        </button>
      </li>
    );
  });

  if (removed && !quote.lines.some(line => line.id === removed.line.id)) {
    const { line, index } = removed;
    rows.splice(index, 0, (
      <li className="cart-undo" key="undo">
        <span role="status">{t("Đã xóa")} {productName(line.name)}.</span>
        <button ref={undo} type="button" className="text-button underlined" onClick={() => {
          onQuantity(line.id, line.quantity);
          setRemoved(null);
          requestAnimationFrame(() => document.getElementById("remove-" + line.id)?.focus({ preventScroll: true }));
        }}>{t("Hoàn tác")}</button>
      </li>
    ));
  }

  return (
    <section className="checkout-card cart-products" aria-label={t("Sản phẩm trong giỏ")}>
      {count > 0 && <div className="checkout-card-head">
        <h2><ShoppingBasket size={21} aria-hidden="true" /> {t("Sản phẩm")} <span className="item-count">{formatNumber(count)}</span></h2>
        <a className="checkout-edit" href="#cua-hang">{t("Mua thêm")}</a>
      </div>}
      {rows.length > 0 && <ul className="cart-product-list">{rows}</ul>}
      {!count && <EmptyState title={t("Giỏ hàng đang trống")} detail={t("Chọn sản phẩm tại cửa hàng để bắt đầu đơn của bạn.")}
        action={<a className="button button-primary" href="#cua-hang">{t("Khám phá cửa hàng")}</a>} />}
    </section>
  );
}

function ReviewProducts({ quote, count, pending }: { quote: Quote; count: number; pending: boolean }) {
  const { t, formatNumber, formatMoney, productName } = useLanguage();
  return (
    <section className="checkout-card">
      <div className="checkout-card-head">
        <h2><ShoppingBasket size={21} aria-hidden="true" /> {t("Sản phẩm")} <span className="item-count">{formatNumber(count)}</span></h2>
        <a className="checkout-edit" href={pending ? undefined : steps[0].href} aria-disabled={pending || undefined} aria-label={t("Sửa giỏ hàng")}>{t("Sửa giỏ")}</a>
      </div>
      <ul className="review-products">
        {quote.lines.map(line => <li key={line.id}>
          <ProductArt photo={line.photo} />
          <div><h3>{productName(line.name)}{hasSharedProductName(line) && " · " + line.id}</h3><p>{line.quantity} × {formatMoney(line.price)}</p></div>
          <strong>{formatMoney(line.quantity * line.price)}</strong>
        </li>)}
      </ul>
    </section>
  );
}

function DeliveryChoices({ delivery, fee, onChange, pending }: {
  delivery: Delivery; fee: number; onChange: (value: Delivery) => void; pending: boolean;
}) {
  const { t, formatMoney } = useLanguage();
  return (
    <fieldset className="checkout-card delivery-panel" disabled={pending}>
      <legend className="visually-hidden">{t("Cách nhận hàng")}</legend>
      <h2 aria-hidden="true">{t("Cách nhận hàng")}</h2>
      <div className="delivery-choices">
        {(["pickup", "delivery"] as const).map(value => {
          const { label, Icon } = methods[value];
          return <label className="delivery-choice" key={value}>
            <span className="delivery-symbol"><Icon size={22} aria-hidden="true" /></span>
            <input type="radio" name="delivery" value={value} checked={value === delivery} onChange={() => onChange(value)} />
            <strong>{t(label)}</strong>
            <span className="delivery-price">{value === "pickup" || fee === 0 ? t("Miễn phí") : formatMoney(fee)}</span>
            <small>{value === "pickup" ? t("Thanh toán tại quầy khi lấy đơn.") : fee === 0 ? t("Thanh toán khi nhận hàng.") : t("Miễn phí từ ") + formatMoney(FREE_DELIVERY_MINIMUM) + "."}</small>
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
  const { t } = useLanguage();
  function input(field: Exclude<keyof Contact, "note">, label: string, autoComplete: string, type = "text") {
    const error = errors[field];
    return <div className={field === "email" || field === "address" ? "full-field" : undefined}>
      <label htmlFor={"checkout-" + field}>{t(label)}</label>
      <input id={"checkout-" + field} name={field} type={type} autoComplete={autoComplete}
        inputMode={field === "postalCode" ? "numeric" : undefined} autoCapitalize={type === "email" ? "none" : undefined}
        spellCheck={type === "email" ? false : undefined} maxLength={contactLimits[field]} required
        value={contact[field]} onChange={event => onChange(field, event.target.value)}
        aria-invalid={error ? true : undefined} aria-describedby={error ? "error-" + field : undefined} />
      {error && <p id={"error-" + field} className="field-error">{t(error)}</p>}
    </div>;
  }
  return <>
    <section className="checkout-card recipient-card" aria-labelledby="checkout-personal-title">
      <h2 id="checkout-personal-title"><UserRound size={20} aria-hidden="true" /> {t("Thông tin cá nhân")}</h2>
      <p className="recipient-hint">{t("Sau khi đặt hàng, thiết bị này sẽ nhớ thông tin người nhận cho lần sau.")}</p>
      <div className="form-grid">
        {input("name", t("Họ tên người nhận"), "shipping name")}
        {input("phone", t("Số điện thoại"), "shipping tel", "tel")}
        {input("email", t("Email liên hệ"), "shipping email", "email")}
      </div>
    </section>
    {delivery === "delivery" && <section className="checkout-card recipient-card" aria-labelledby="checkout-address-title">
      <h2 id="checkout-address-title"><MapPin size={20} aria-hidden="true" /> {t("Địa chỉ giao hàng")}</h2>
      <div className="form-grid">
        {input("postalCode", t("Mã vùng (mã bưu chính)"), "shipping postal-code")}
        {input("city", t("Thành phố"), "shipping address-level2")}
        {input("address", t("Tên đường và số nhà"), "shipping address-line1")}
      </div>
    </section>}
    <div className="checkout-card recipient-card form-grid">
      <div className="full-field">
        <label htmlFor="checkout-note">{t("Ghi chú đơn hàng")} <span>{t("(không bắt buộc)")}</span></label>
        <textarea id="checkout-note" name="note" rows={2} maxLength={contactLimits.note} value={contact.note} onChange={event => onChange("note", event.target.value)}
          aria-invalid={errors.note ? true : undefined} aria-describedby={errors.note ? "error-note" : undefined} />
        {errors.note && <p id="error-note" className="field-error">{t(errors.note)}</p>}
      </div>
    </div>
  </>;
}

export function Checkout({
  snapshot, cart, path, selectedCode, onChooseCode, onRemoveCode, delivery, onDelivery, onQuantity, onOrder, pending, error,
}: {
  snapshot: MarketSnapshot; cart: Cart; path: string; selectedCode: string; onChooseCode: () => void; onRemoveCode: () => void;
  delivery: Delivery; onDelivery: (value: Delivery) => void; onQuantity: (id: string, value: number) => void;
  onOrder: (values: CheckoutValues) => void; pending: boolean; error: string;
}) {
  const { t, formatNumber, formatMoney } = useLanguage();
  const { member } = snapshot;
  const memberId = member?.id ?? null;
  const [saved] = useState(() => readSavedRecipient(memberId));
  const [draft, setDraft] = useState(() => readContactDraft(memberId));
  const recipient = { ...saved, ...draft };
  const profileName = member?.name !== "Thành viên ANZ" ? member?.name : "";
  const contact: Contact = {
    name: recipient.name ?? profileName ?? "",
    phone: recipient.phone ?? member?.phone ?? "",
    email: recipient.email ?? member?.email ?? "",
    postalCode: delivery === "delivery" ? recipient.postalCode ?? "" : "",
    city: delivery === "delivery" ? recipient.city ?? "" : "",
    address: delivery === "delivery" ? recipient.address ?? "" : "",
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
  const needsDetails = path === steps[2].href && count > 0 && !!missing;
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
    try { sessionStorage.setItem(checkoutDraftKey, JSON.stringify({ memberId, contact: draft })); }
    catch { /* Keep the draft in memory if storage is unavailable. */ }
  }, [memberId, draft]);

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
        {count > 0 && <nav aria-label={t("Các bước đặt hàng")}>
          <ol className="checkout-steps">
            {steps.map(({ href, label }, index) => {
              const done = index < step;
              const content = <><span className="checkout-mark" aria-hidden="true">{done ? <Check size={15} strokeWidth={3} /> : index + 1}</span>{t(label)}</>;
              return <li key={href} data-done={done} aria-current={index === step ? "step" : undefined}>
                {done && !pending ? <a href={href} aria-label={t("Quay lại bước ") + t(label)}>{content}</a> : <span>{content}</span>}
              </li>;
            })}
          </ol>
        </nav>}
        <div className="checkout-title-row">
          <h1 id="checkout-title" ref={heading} tabIndex={-1}>{t(steps[step].title)}</h1>
        </div>
      </header>
      <form className={"checkout-layout" + (count ? "" : " checkout-empty")} onSubmit={submit} noValidate>
        <div className="checkout-details">
          {isCart && <CartProducts quote={quote} count={count} onQuantity={onQuantity} />}
          {isDelivery && <>
            <DeliveryChoices delivery={delivery} onChange={onDelivery} pending={pending}
              fee={delivery === "delivery" ? quote.deliveryFee : getQuote(cart, "delivery", selectedCode, snapshot.points).deliveryFee} />
            <Recipient contact={contact} delivery={delivery} errors={tried ? errors : {}} onChange={changeContact} />
          </>}
          {isReview && <>
            <section className="checkout-card">
              <div className="checkout-card-head">
                <h2><MethodIcon size={21} aria-hidden="true" /> {t(methodLabel)}</h2>
                <a className="checkout-edit" href={pending ? undefined : steps[1].href} aria-disabled={pending || undefined} aria-label={t("Sửa thông tin nhận hàng")}><Pencil size={15} aria-hidden="true" /> {t("Sửa")}</a>
              </div>
              <div className="recipient-copy">
                <h3>{t("Thông tin cá nhân")}</h3>
                <p><strong>{contact.name}</strong></p><p>{contact.phone}</p><p>{contact.email}</p>
              </div>
              {delivery === "delivery" && <div className="recipient-copy">
                <h3>{t("Địa chỉ giao hàng")}</h3><p>{formatDeliveryAddress(contact)}</p>
              </div>}
              {contact.note.trim() && <p className="review-note">{t("Ghi chú ·")} {contact.note}</p>}
              <div className="review-payment"><CreditCard size={19} aria-hidden="true" /> {delivery === "pickup" ? t("Thanh toán tại cửa hàng khi lấy đơn") : t("Thanh toán khi nhận hàng")}</div>
            </section>
            <ReviewProducts quote={quote} count={count} pending={pending} />
          </>}
        </div>
        {count > 0 && <aside className="checkout-summary" aria-labelledby="checkout-receipt-title">
          <div className="checkout-receipt">
            <h2 id="checkout-receipt-title"><ReceiptText size={22} aria-hidden="true" />{isCart ? t("Tóm tắt giỏ hàng") : t("Chi tiết thanh toán")}</h2>
            <div className="checkout-receipt-body">
              {isCart ? <>
                <div className="cart-estimate"><span>{t("Tạm tính")} <small>({formatNumber(count)} {t("sản phẩm)")}</small></span><strong>{formatMoney(quote.subtotal)}</strong></div>
                {selectedCode && <p className="cart-reserved-code"><Ticket size={16} aria-hidden="true" /> {t("Mã đã chọn ·")} {selectedCode}</p>}
                <p className="cart-estimate-note">{t("Phí giao hàng và ưu đãi được tính khi bạn chọn cách nhận hàng.")}</p>
              </> : <>
                <div className="checkout-voucher">
                  <button type="button" aria-haspopup="dialog" className="voucher-button" ref={couponButton} disabled={pending}
                    aria-describedby={quote.offerError ? "checkout-coupon-error" : undefined} onClick={onChooseCode}>
                    <Ticket size={20} aria-hidden="true" /><span>{selectedCode ? t("Đổi mã ưu đãi") : t("Chọn mã ưu đãi")}</span>
                  </button>
                  {selectedCode && <div className="coupon-status"><span role="status">
                    {quote.code && <CircleCheck size={16} aria-hidden="true" />}{quote.code ? t("Đã áp dụng ") : t("Đã chọn ")}{selectedCode}</span>
                    <button className="text-button underlined" type="button" disabled={pending} onClick={() => {
                      onRemoveCode(); couponButton.current?.focus();
                    }}>{t("Bỏ mã")}</button></div>}
                  {quote.offerError && <p className="field-error" id="checkout-coupon-error" role="status">{t(quote.offerError)}</p>}
                </div>
                <Totals quote={quote} showDelivery={delivery === "delivery"} />
                {snapshot.member && <p className="checkout-points"><Star size={17} aria-hidden="true" /><span><b>+{formatNumber(quote.points)} {t("điểm")}</b> {t("khi đơn hoàn tất")}</span></p>}
              </>}
              <div className="checkout-actions">
                {error && <p className="field-error" role="alert">{t(error)}</p>}
                <div className="checkout-action-row">
                  <div className="checkout-action-total"><span>{isCart ? t("Tạm tính") : t("Tổng cộng")}</span><strong>{formatMoney(isCart ? quote.subtotal : quote.total)}</strong></div>
                  <button className="button button-primary" type="submit" disabled={pending}>
                    {isCart ? t("Chọn cách nhận hàng") : isDelivery ? t("Kiểm tra đơn hàng") : pending ? t("Đang gửi đơn…") : t("Xác nhận đặt hàng")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </aside>}
      </form>
    </section>
  );
}
