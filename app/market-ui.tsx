"use client";

import { useLanguage } from "./language";
import { Check, Minus, Plus, Search, ShoppingBag, ShoppingBasket, X } from "lucide-react";
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { formatProductSize, formatProductUnitPrice, MAX_QUANTITY, nextPointReward, type Product, type Quote } from "../lib/market";

export function Brand({ footer = false }: { footer?: boolean }) {
  const { t } = useLanguage();
  return (
    <a className={"brand" + (footer ? " brand-footer" : "")} href="#trang-chu" aria-label={t("ANZ MARKET · Trang chủ")}>
      <picture className="brand-mark" aria-hidden="true">
        <source media="(max-width: 700px)" srcSet="/market/anz-logo-mobile.svg" />
        <img src="/market/anz-logo-desktop.svg" alt="" width={101} height={70} />
      </picture>
      <span className="brand-label">
        <span className="brand-word">ANZ<span> MARKET</span></span>
        {!footer && <small className="brand-kind">{t("Vegyesbolt")}</small>}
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

export function ProductMeasurement({ product }: { product: Product }) {
  const { formatMoney, formatNumber } = useLanguage();
  const size = formatProductSize(product, formatNumber);
  if (!size || ["1 đơn vị", "ml", "g"].includes(size)) return null;
  const unitPrice = formatProductUnitPrice(product, formatMoney);
  return (
    <span className="product-measurement">
      <span className="product-size">{size}</span>
      {unitPrice && <span className="product-unit-price">{unitPrice}</span>}
    </span>
  );
}

export function Quantity({ name, value, onChange, onFirstAdd }: {
  name: string; value: number; onChange: (value: number) => void; onFirstAdd?: () => void;
}) {
  const { t } = useLanguage();
  const plus = useRef<HTMLButtonElement>(null);
  const empty = value === 0;
  const addLabel = t("Thêm vào giỏ");
  const IncreaseIcon = empty ? ShoppingBasket : Plus;
  return (
    <div className={empty ? "quantity quantity-empty" : "quantity"} role="group" aria-label={t("Số lượng ") + name}>
      {!empty && <>
        <button type="button" aria-label={t("Giảm số lượng ") + name} onClick={() => {
          if (value === 1 && onFirstAdd) plus.current?.focus();
          onChange(value - 1);
        }}><Minus size={16} aria-hidden="true" /></button>
        <span aria-live="polite">{value}</span>
      </>}
      <button ref={plus} type="button" className={empty ? "add-button" : undefined}
        aria-label={empty ? addLabel + ", " + name : t("Tăng số lượng ") + name}
        onClick={empty && onFirstAdd ? onFirstAdd : () => onChange(value + 1)} disabled={value >= MAX_QUANTITY}>
        <IncreaseIcon size={empty ? 17 : 16} strokeWidth={2.25} aria-hidden="true" />
        {empty && addLabel}
      </button>
    </div>
  );
}

export function PointsProgress({ points, compact = false }: { points: number; compact?: boolean }) {
  const { t, formatNumber } = useLanguage();
  const { pointsCost, percent } = nextPointReward(points);
  const remaining = Math.max(0, pointsCost - points);
  return (
    <div className={"points-progress" + (compact ? " points-progress-compact" : "")}>
      <progress value={Math.min(points, pointsCost)} max={pointsCost} aria-label={t("Tiến độ đổi mức giảm @%", percent)} />
      <span>{remaining ? <>{t("Còn")} <strong>{formatNumber(remaining)} {t("điểm")}</strong> {t("để đổi mức giảm")} {percent}%</> : <><Check size={15} /> {t("Đủ điểm đổi mức giảm")} {percent}%</>}</span>
    </div>
  );
}

export function Dialog({ title, children, onDismiss, printable = false, className = "" }: {
  title: string; children: ReactNode; onDismiss: () => void; printable?: boolean; className?: string;
}) {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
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
      className={["market-dialog", printable && "printable-receipt", className].filter(Boolean).join(" ")}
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
          <button type="button" className="icon-button" aria-label={t("Đóng")} onClick={onDismiss}><X size={23} /></button>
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
  const { t, formatNumber, formatMoney } = useLanguage();
  return (
    <dl className="totals">
      <div><dt>{t("Tạm tính")}</dt><dd>{formatMoney(quote.subtotal)}</dd></div>
      {quote.discount > 0 && <div className="discount-total"><dt>{quote.pointsRedeemed ? t("Đổi @ điểm", formatNumber(quote.pointsRedeemed)) : t("Giảm giá")}</dt><dd>−{formatMoney(quote.discount)}</dd></div>}
      {showDelivery && <div><dt>{t("Phí giao hàng")}</dt><dd>{quote.deliveryFee ? formatMoney(quote.deliveryFee) : t("Miễn phí")}</dd></div>}
      <div className="grand-total"><dt>{t("Tổng cộng")}</dt><dd>{formatMoney(quote.total)}</dd></div>
    </dl>
  );
}
