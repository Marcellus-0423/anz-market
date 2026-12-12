"use client";

import { useLanguage } from "./language";
import {
  Bell, Bookmark, Check, ChevronRight, CircleCheck, ClipboardList,
  Gift, Leaf, LockKeyhole, QrCode, ReceiptText, ShoppingBag, Star, Store, Ticket, Truck,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState, type ReactNode } from "react";
import {
  hasFreshProduce, offers, orderStatus, produceOffer,
  type MarketSnapshot, type Offer,
} from "../lib/market";
import { Catalog, type ProductActions } from "./market-catalog";
import { MemberOverview } from "./market-member";
import { EmptyState, Totals } from "./market-ui";

type OfferActions = { onActivate: (offer: Offer) => void; onSave: (offer: Offer) => void; onUse: (offer: Offer) => void; pending: string };
export const offerIcons = { leaf: Leaf, truck: Truck, gift: Gift };

export function Home({ snapshot, loading, loadError, phoneAction, onClearSearch, cart, favorites, onFavorite, onProduct, onAdd, onQuantity, ...offerActions }: {
  snapshot: MarketSnapshot; loading: boolean; loadError: string; phoneAction: ReactNode; onClearSearch: () => void;
} & ProductActions & OfferActions) {
  const { t, formatMoney } = useLanguage();
  return (
    <>
      <h1 className="visually-hidden">ANZ MARKET</h1>
      <div className="storefront-intro">
        <MemberOverview snapshot={snapshot} loading={loading} loadError={loadError} />
        {phoneAction}
        <section className="market-promo" aria-labelledby="market-promo-title">
          <div className={hasFreshProduce ? "promo-picture produce-picture" : "promo-picture"} aria-hidden="true" />
          <div className="promo-copy">
            {hasFreshProduce ? (
              <>
                <span className="promo-code"><Ticket size={15} aria-hidden="true" /> {t("Mã")} {produceOffer.code}</span>
                <h2 id="market-promo-title">{t("Rau củ tươi,")}<br /><em>{t("giảm")} {produceOffer.value.slice(1)}.</em></h2>
                <p>{t("Cho đơn rau củ, trái cây từ")} <b>{formatMoney(produceOffer.minimum)}</b>.</p>
                <a className="button promo-action" href="#uu-dai">{t("Xem phiếu ưu đãi")}</a>
              </>
            ) : (
              <>
                <h2 id="market-promo-title">{t("Tạp hóa")}<br /><em>ANZ MARKET</em></h2>
                <a className="button promo-action" href="#cua-hang">{t("Xem sản phẩm")}</a>
              </>
            )}
          </div>
        </section>
        <Catalog featured cart={cart} favorites={favorites} onFavorite={onFavorite}
          onProduct={onProduct} onAdd={onAdd} onQuantity={onQuantity} onClearSearch={onClearSearch} />
      </div>
      <section className="home-coupons" aria-labelledby="home-coupons-title">
        <div className="shelf-heading">
          <h2 id="home-coupons-title">{t("Phiếu ưu đãi")}</h2>
          <a className="section-link" href="#uu-dai">{t("Xem tất cả")}</a>
        </div>
        <div className="coupon-rail">
          {offers.map(offer => <CouponCard key={offer.code} offer={offer} snapshot={snapshot} compact {...offerActions} />)}
        </div>
      </section>
    </>
  );
}

function CouponCard({ offer, snapshot, onActivate, onSave, onUse, pending, compact = false }: { offer: Offer; snapshot: MarketSnapshot; compact?: boolean } & OfferActions) {
  const { t } = useLanguage();
  const active = snapshot.activatedOffers.includes(offer.code);
  const saved = snapshot.savedOffers.includes(offer.code);
  const isReward = "pointsCost" in offer;
  const locked = isReward && (!snapshot.member || snapshot.points < offer.pointsCost);

  return (
    <article className={"loyalty-coupon offer-" + offer.color + (compact ? " coupon-compact" : "")}>
      <div className="loyalty-coupon-value">
        <img src={offer.image} alt="" width={768} height={512} decoding="async" loading={compact ? "eager" : "lazy"} />
        <strong>{offer.value}</strong>
      </div>
      <div className="loyalty-coupon-details">
        <h3>{t(compact ? offer.label : offer.title)}</h3>
        <p>{t(offer.description)}</p>
        {!compact && <div className="loyalty-coupon-meta">
          <span className="coupon-code"><Ticket size={14} />{offer.code}</span>
          <button type="button" className="icon-button coupon-save" aria-label={(saved ? t("Bỏ lưu ") : t("Lưu ")) + offer.code} aria-pressed={saved} disabled={pending === offer.code} onClick={() => onSave(offer)}><Bookmark size={18} fill={saved ? "currentColor" : "none"} /></button>
        </div>}
        {locked ? <a className="button button-outline coupon-activate" href="#tich-diem"><LockKeyhole size={15} /> {t("Xem mốc đổi điểm")}</a> : (
          <>
            <button type="button" className="button button-primary coupon-use" aria-haspopup={isReward ? undefined : "dialog"} onClick={() => onUse(offer)}>
              {isReward ? <><ShoppingBag size={18} aria-hidden="true" /> {t("Dùng cho đơn web")}</> : <><QrCode size={18} aria-hidden="true" /> {t("Dùng mã")}</>}
            </button>
            <button type="button" className="text-button underlined coupon-activate" aria-pressed={active}
              aria-label={(active ? t("Tắt phiếu ") : t("Kích hoạt ")) + offer.code}
              disabled={pending === offer.code} onClick={() => onActivate(offer)}>
              {active ? <><Check size={16} aria-hidden="true" /> {t("Đã kích hoạt")}</> : t("Kích hoạt")}
            </button>
          </>
        )}
      </div>
    </article>
  );
}

export function OfferPass({ offer, onApply }: { offer: Offer; onApply: (offer: Offer) => void }) {
  const { t } = useLanguage();
  return (
    <div className="offer-pass">
      <p>{t(offer.description)}</p>
      <figure className="offer-qr">
        <QRCodeSVG value={offer.code} size={203} marginSize={4} level="M" role="img" title={t("Mã QR ưu đãi ") + offer.code} />
        <figcaption>{offer.code}</figcaption>
      </figure>
      <p>{offer.code === "FREESHIP" ? t("Đưa mã cho nhân viên nếu bạn đặt giao tận nơi tại quầy.") : t("Đưa mã cho nhân viên quét khi thanh toán tại quầy.")}</p>
      <button type="button" className="button button-primary" onClick={() => onApply(offer)}>
        <ShoppingBag size={18} aria-hidden="true" /> {t("Áp vào đơn đặt hàng")}
      </button>
    </div>
  );
}

export function Offers({ snapshot, ...actions }: { snapshot: MarketSnapshot } & OfferActions) {
  const { t } = useLanguage();
  const [filter, setFilter] = useState<"all" | "active" | "saved">("all");
  const active = offers.filter(({ code }) => snapshot.activatedOffers.includes(code));
  const saved = offers.filter(({ code }) => snapshot.savedOffers.includes(code));
  const filters = [
    { id: "all", label: t("Tất cả"), icon: Ticket },
    { id: "active", label: t("Đã kích hoạt (") + active.length + ")", icon: Check },
    { id: "saved", label: t("Đã lưu (") + saved.length + ")", icon: Bookmark },
  ] as const;
  const shown = filter === "all" ? offers : filter === "active" ? active : saved;

  return (
    <section className="page-section">
      <div className="section-heading offers-heading">
        <div className="market-banner"><h1>{t("Phiếu ưu đãi")}</h1></div>
        <p>{t("Chọn “Dùng mã” để mở mã quét tại quầy. Khi đặt trên web, bạn có thể dùng một phiếu ưu đãi hoặc đổi điểm giảm tiền hàng.")}</p>
      </div>
      <div className="category-bar" aria-label={t("Lọc ưu đãi")}>
        {filters.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className="category-chip" aria-pressed={filter === id} onClick={() => setFilter(id)}><Icon size={17} /> {t(label)}</button>
        ))}
      </div>
      {shown.length ? (
        <div className="offer-grid">
          {shown.map((offer) => <CouponCard key={offer.code} offer={offer} snapshot={snapshot} {...actions} />)}
        </div>
      ) : <EmptyState title={filter === "active" ? t("Chưa kích hoạt phiếu nào") : t("Chưa lưu ưu đãi nào")} detail={t("Mở danh sách để chọn phiếu cho lần mua tiếp theo.")} action={<button className="button button-outline" type="button" onClick={() => setFilter("all")}>{t("Xem ưu đãi")}</button>} />}
    </section>
  );
}

export function Orders({ snapshot, selected, justPlaced, loading, onReceipt, onNotifications, orderNotifications }: {
  snapshot: MarketSnapshot; selected: string; justPlaced: boolean; loading: boolean;
  onReceipt: () => void; onNotifications: () => void; orderNotifications: boolean;
}) {
  const { t, formatNumber, formatMoney, formatDate, productName } = useLanguage();
  const order = snapshot.orders.find(({ id }) => id === selected);

  return (
    <section className="page-section orders-page">
      <div className="section-heading"><div><h1>{t("Đơn hàng của tôi")}</h1><p>{snapshot.member ? t("Tra cứu trạng thái, điểm thưởng và phiếu mua hàng.") : t("Theo dõi các đơn bạn đã đặt trên thiết bị này.")}</p></div></div>
      {justPlaced && order?.status === "new" && (
        <div className="panel order-confirmation">
          <span className="feature-icon"><CircleCheck size={23} aria-hidden="true" /></span>
          <div role="status">
            <h2>{t("Đã gửi đơn hàng")}</h2>
            <p>{order.id} · {formatMoney(order.quote.total)}</p>
          </div>
          <a className="button button-outline" href="#cua-hang">{t("Mua tiếp")}</a>
        </div>
      )}
      {loading ? <p role="status" className="loading-panel">{t("Đang tải đơn hàng…")}</p> : snapshot.orders.length ? (
        <div className="orders-layout">
          {order && (
            <article className="panel order-detail">
              <div className="order-detail-heading"><span className="feature-icon"><ClipboardList size={23} /></span><div><h2>{order.id}</h2><p>{formatDate(order.createdAt)}</p></div><span className={"order-status status-" + order.status}>{t(orderStatus(order))}</span></div>
              {order.status !== "cancelled" && <ol className="order-progress" aria-label={t("Tiến trình đơn hàng")}>
                {(["new", "confirmed", "ready", "completed"] as const).map((step, index, steps) => (
                  <li key={step} data-done={index < steps.findIndex(value => value === order.status)} aria-current={order.status === step ? "step" : undefined}>
                    <span className="progress-mark" aria-hidden="true"><Check size={12} /></span>
                    {step === "new" ? t("Đã đặt") : t(orderStatus({ ...order, status: step }))}
                  </li>
                ))}
              </ol>}
              <p className="order-method">{order.delivery === "delivery" ? <Truck size={19} /> : <Store size={19} />}{order.delivery === "delivery" ? t("Giao tận nơi") : t("Nhận tại cửa hàng")}</p>
              <ul className="receipt-lines">
                {order.quote.lines.map((line) => <li key={line.id}><span>{line.quantity} × {productName(line.name)}</span><b>{formatMoney(line.price * line.quantity)}</b></li>)}
              </ul>
              <Totals quote={order.quote} />
              {order.status === "cancelled" && !!order.quote.pointsRedeemed && <div className="points-note"><CircleCheck size={19} /> {t("Đã hoàn")} {formatNumber(order.quote.pointsRedeemed)} {t("điểm vào tài khoản.")}</div>}
              {snapshot.member && order.status === "completed" && <div className="points-note"><CircleCheck size={19} /> {t("Đã cộng")} {order.pointsEarned} {t("điểm vào tài khoản.")}</div>}
              {order.status === "completed" && <button className="button button-primary" type="button" onClick={onReceipt}><ReceiptText size={17} /> {t("Xem phiếu mua hàng")}</button>}
              {snapshot.member && order.status !== "completed" && order.status !== "cancelled" && <>
                <div className="points-note"><Star size={19} /> {t("Nhận")} {order.quote.points} {t("điểm khi đơn hoàn tất.")}</div>
                {!orderNotifications && <button className="button button-outline" type="button" onClick={onNotifications}><Bell size={17} /> {t("Báo trạng thái đơn")}</button>}
              </>}
            </article>
          )}
          <div className="panel orders-list" aria-label={t("Các đơn hàng")}>
            {snapshot.orders.map((item) => (
              <a className={"order-entry" + (order?.id === item.id ? " order-current" : "")} href={"#don-hang/" + item.id} key={item.id} aria-current={order?.id === item.id ? "page" : undefined}>
                <span className="feature-icon"><ShoppingBag size={20} /></span><span><b>{item.id}</b><small>{formatDate(item.createdAt)} · {t(orderStatus(item))}</small></span><ChevronRight size={17} aria-hidden="true" />
              </a>
            ))}
          </div>
          {!order && <div className="panel order-placeholder"><EmptyState title={selected ? t("Không tìm thấy đơn hàng") : t("Chọn một đơn hàng")} detail={t("Mở đơn hàng trong danh sách để xem chi tiết.")} /></div>}
        </div>
      ) : <EmptyState title={t("Bạn chưa có đơn hàng")} detail={snapshot.member ? t("Đơn hàng của bạn sẽ xuất hiện ở đây sau khi đặt.") : t("Đơn đầu tiên bạn đặt trên thiết bị này sẽ xuất hiện ở đây.")} action={<a className="button button-primary" href="#cua-hang">{t("Mua sắm ngay")}</a>} />}
    </section>
  );
}
