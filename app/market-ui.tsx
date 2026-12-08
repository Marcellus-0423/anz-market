"use client";

import { Check, Minus, Plus, Search, ShoppingBag, X } from "lucide-react";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { formatMoney, formatNumber, formatProductSize, formatProductUnitPrice, MAX_QUANTITY, POINTS_GOAL, type Product, type Quote } from "../lib/market";

export function Brand({ footer = false }: { footer?: boolean }) {
  return (
    <a className={"brand" + (footer ? " brand-footer" : "")} href="#trang-chu" aria-label="ANZ MARKET · Trang chủ">
      <picture className="brand-mark" aria-hidden="true">
        <source media="(max-width: 700px)" srcSet="/market/anz-logo-mobile.svg" />
        <img src="/market/anz-logo-desktop.svg" alt="" width={101} height={70} />
      </picture>
      <span className="brand-label">
        <span className="brand-word">ANZ<span> MARKET</span></span>
        {!footer && <small className="brand-kind" lang="hu">Vegyesbolt</small>}
      </span>
    </a>
  );
}

export function ProductArt({ photo, name }: { photo: string | number; name?: string }) {
  if (typeof photo === "string") {
    return <span className="product-art product-photo"><img src={photo} alt={name ?? ""} width={96} height={96} loading="lazy" decoding="async" /></span>;
  }
  const vegyes = photo >= 8;
  const columns = vegyes ? 2 : 4;
  const tile = vegyes ? photo - 8 : photo;
  const style = {
    "--catalog-x": ((tile % columns) * 100 / (columns - 1)) + "%",
    "--catalog-y": (tile >= columns ? 100 : 0) + "%",
  } as CSSProperties;
  return <span className={vegyes ? "product-art vegyes-art" : "product-art"} style={style} role={name ? "img" : undefined} aria-label={name} aria-hidden={name ? undefined : true}><span /></span>;
}

export function ProductMeasurement({ product, id }: { product: Product; id?: string }) {
  const unitPrice = formatProductUnitPrice(product);
  return (
    <span className="product-measurement" id={id}>
      <span>{formatProductSize(product)}</span>
      {unitPrice && <span>{unitPrice}</span>}
    </span>
  );
}

export function Quantity({ name, value, onChange, onFirstAdd, addLabel }: {
  name: string; value: number; onChange: (value: number) => void; onFirstAdd?: () => void; addLabel?: string;
}) {
  const plus = useRef<HTMLButtonElement>(null);
  const empty = value === 0;
  const addAccessibleName = addLabel ? addLabel + ", " + name : "Thêm " + name + " vào giỏ hàng";
  const IncreaseIcon = empty && addLabel ? ShoppingBag : Plus;
  return (
    <div className={empty ? "quantity quantity-empty" : "quantity"} role="group" aria-label={"Số lượng " + name}>
      {!empty && <>
        <button type="button" aria-label={"Giảm số lượng " + name} onClick={() => {
          if (value === 1 && onFirstAdd) plus.current?.focus();
          onChange(value - 1);
        }}><Minus size={16} /></button>
        <span aria-live="polite">{value}</span>
      </>}
      <button ref={plus} type="button" className={empty ? "add-button" : undefined}
        aria-label={empty ? addAccessibleName : "Tăng số lượng " + name}
        onClick={empty && onFirstAdd ? onFirstAdd : () => onChange(value + 1)} disabled={value >= MAX_QUANTITY}>
        <IncreaseIcon size={empty ? 19 : 16} aria-hidden="true" />
        {empty && addLabel && <span className="add-label">{addLabel}</span>}
      </button>
    </div>
  );
}

export function PointsProgress({ points, compact = false }: { points: number; compact?: boolean }) {
  const remaining = Math.max(0, POINTS_GOAL - points);
  return (
    <div className={"points-progress" + (compact ? " points-progress-compact" : "")}>
      <progress value={Math.min(points, POINTS_GOAL)} max={POINTS_GOAL} aria-label="Tiến độ mở khóa ưu đãi thành viên" />
      <span>{remaining ? <>Còn <strong>{formatNumber(remaining)} điểm</strong> để mở khóa ưu đãi</> : <><Check size={15} /> Đã mở khóa ưu đãi thành viên</>}</span>
    </div>
  );
}

export function Dialog({ title, children, onDismiss, drawer = false, printable = false }: { title: string; children: ReactNode; onDismiss: () => void; drawer?: boolean; printable?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      element?.close();
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className={"market-dialog" + (drawer ? " is-drawer" : "") + (printable ? " printable-receipt" : "")}
      aria-labelledby="market-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss();
      }}
    >
      <div className="dialog-surface">
        <header className="dialog-heading">
          <h2 id="market-dialog-title">{title}</h2>
          <button type="button" className="icon-button" aria-label="Đóng" onClick={onDismiss}><X size={23} /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function EmptyState({ title, detail, action, icon = "bag" }: { title: string; detail: string; action?: ReactNode; icon?: "bag" | "search" }) {
  const Icon = icon === "search" ? Search : ShoppingBag;
  return <div className="empty-state"><span className="feature-icon"><Icon size={25} /></span><h2>{title}</h2><p>{detail}</p>{action}</div>;
}

export function Totals({ quote, showDelivery = true }: { quote: Quote; showDelivery?: boolean }) {
  return (
    <dl className="totals">
      <div><dt>Tạm tính</dt><dd>{formatMoney(quote.subtotal)}</dd></div>
      {quote.discount > 0 && <div className="discount-total"><dt>Giảm giá</dt><dd>−{formatMoney(quote.discount)}</dd></div>}
      {showDelivery && <div><dt>Phí giao hàng</dt><dd>{quote.deliveryFee ? formatMoney(quote.deliveryFee) : "Miễn phí"}</dd></div>}
      <div className="grand-total"><dt>Tổng cộng</dt><dd>{formatMoney(quote.total)}</dd></div>
    </dl>
  );
}
