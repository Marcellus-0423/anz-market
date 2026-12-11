"use client";

import {
  BadgeCheck, Bell, Bookmark, Check, ChevronRight, CircleCheck, ClipboardList, Coins, FileText,
  Gift, Leaf, LockKeyhole, LogIn, Package, QrCode, ReceiptText, ShoppingBag, Star, Store, Ticket, Truck, UserRoundPlus,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState, type ReactNode } from "react";
import {
  DEMO_POINTS, formatDate, formatMoney, formatNumber, hasFreshProduce, nextPointReward, offers, orderStatus, pointRewards, POINTS_SPEND, produceOffer,
  type CustomerOrder, type MarketSnapshot, type Offer,
} from "../lib/market";
import { Catalog, type ProductActions } from "./market-catalog";
import { MemberOverview } from "./market-member";
import { ReferralInvite } from "./market-referral";
import { EmptyState, Totals } from "./market-ui";

type OfferActions = { onActivate: (offer: Offer) => void; onSave: (offer: Offer) => void; onUse: (offer: Offer) => void; pending: string };
export const offerIcons = { leaf: Leaf, truck: Truck, gift: Gift };

export function Home({ snapshot, loading, phoneAction, onClearSearch, cart, favorites, onFavorite, onProduct, onAdd, onQuantity, ...offerActions }: {
  snapshot: MarketSnapshot; loading: boolean; phoneAction: ReactNode; onClearSearch: () => void;
} & ProductActions & OfferActions) {
  return (
    <>
      <h1 className="visually-hidden">ANZ MARKET</h1>
      <div className="storefront-intro">
        <MemberOverview snapshot={snapshot} loading={loading} />
        {phoneAction}
        <section className="market-promo" aria-labelledby="market-promo-title">
          <div className={hasFreshProduce ? "promo-picture produce-picture" : "promo-picture"} aria-hidden="true" />
          <div className="promo-copy">
            {hasFreshProduce ? (
              <>
                <span className="promo-code"><Ticket size={15} aria-hidden="true" /> Mã {produceOffer.code}</span>
                <h2 id="market-promo-title">Rau củ tươi,<br /><em>giảm {produceOffer.value.slice(1)}.</em></h2>
                <p>Cho đơn rau củ, trái cây từ <b>{formatMoney(produceOffer.minimum)}</b>.</p>
                <a className="button promo-action" href="#uu-dai">Xem phiếu ưu đãi</a>
              </>
            ) : (
              <>
                <h2 id="market-promo-title">Tạp hóa<br /><em>ANZ MARKET</em></h2>
                <a className="button promo-action" href="#cua-hang">Xem sản phẩm</a>
              </>
            )}
          </div>
        </section>
        <Catalog featured demo={snapshot.demo} cart={cart} favorites={favorites} onFavorite={onFavorite}
          onProduct={onProduct} onAdd={onAdd} onQuantity={onQuantity} onClearSearch={onClearSearch} />
      </div>
      <section className="home-coupons" aria-labelledby="home-coupons-title">
        <div className="shelf-heading">
          <h2 id="home-coupons-title">Phiếu ưu đãi</h2>
          <a className="section-link" href="#uu-dai">Xem tất cả</a>
        </div>
        <div className="coupon-rail">
          {offers.map(offer => <CouponCard key={offer.code} offer={offer} snapshot={snapshot} compact {...offerActions} />)}
        </div>
      </section>
    </>
  );
}

function CouponCard({ offer, snapshot, onActivate, onSave, onUse, pending, compact = false }: { offer: Offer; snapshot: MarketSnapshot; compact?: boolean } & OfferActions) {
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
        <h3>{compact ? offer.label : offer.title}</h3>
        <p>{offer.description}</p>
        {!compact && <div className="loyalty-coupon-meta">
          <span className="coupon-code"><Ticket size={14} />{offer.code}</span>
          <button type="button" className="icon-button coupon-save" aria-label={(saved ? "Bỏ lưu " : "Lưu ") + offer.code} aria-pressed={saved} disabled={pending === offer.code} onClick={() => onSave(offer)}><Bookmark size={18} fill={saved ? "currentColor" : "none"} /></button>
        </div>}
        {locked ? <a className="button button-outline coupon-activate" href="#tich-diem"><LockKeyhole size={15} /> Xem mốc đổi điểm</a> : (
          <>
            <button type="button" className="button button-primary coupon-use" aria-haspopup={isReward ? undefined : "dialog"} onClick={() => onUse(offer)}>
              {isReward ? <><ShoppingBag size={18} aria-hidden="true" /> Dùng cho đơn web</> : <><QrCode size={18} aria-hidden="true" /> Dùng mã</>}
            </button>
            <button type="button" className="text-button underlined coupon-activate" aria-pressed={active}
              aria-label={(active ? "Tắt phiếu " : "Kích hoạt ") + offer.code}
              disabled={pending === offer.code} onClick={() => onActivate(offer)}>
              {active ? <><Check size={16} aria-hidden="true" /> Đã kích hoạt</> : "Kích hoạt"}
            </button>
          </>
        )}
      </div>
    </article>
  );
}

export function OfferPass({ offer, onApply }: { offer: Offer; onApply: (offer: Offer) => void }) {
  return (
    <div className="offer-pass">
      <p>{offer.description}</p>
      <figure className="offer-qr">
        <QRCodeSVG value={offer.code} size={203} marginSize={4} level="M" role="img" title={"Mã QR ưu đãi " + offer.code} />
        <figcaption>{offer.code}</figcaption>
      </figure>
      <p>{offer.code === "FREESHIP" ? "Đưa mã cho nhân viên nếu bạn đặt giao tận nơi tại quầy." : "Đưa mã cho nhân viên quét khi thanh toán tại quầy."}</p>
      <button type="button" className="button button-primary" onClick={() => onApply(offer)}>
        <ShoppingBag size={18} aria-hidden="true" /> Áp vào đơn đặt hàng
      </button>
    </div>
  );
}

export function Offers({ snapshot, ...actions }: { snapshot: MarketSnapshot } & OfferActions) {
  const [filter, setFilter] = useState<"all" | "active" | "saved">("all");
  const active = offers.filter(({ code }) => snapshot.activatedOffers.includes(code));
  const saved = offers.filter(({ code }) => snapshot.savedOffers.includes(code));
  const filters = [
    { id: "all", label: "Tất cả", icon: Ticket },
    { id: "active", label: "Đã kích hoạt (" + active.length + ")", icon: Check },
    { id: "saved", label: "Đã lưu (" + saved.length + ")", icon: Bookmark },
  ] as const;
  const shown = filter === "all" ? offers : filter === "active" ? active : saved;

  return (
    <section className="page-section">
      <div className="section-heading offers-heading">
        <div className="market-banner"><h1>Phiếu ưu đãi</h1></div>
        <p>Chọn “Dùng mã” để mở mã quét tại quầy. Khi đặt trên web, bạn có thể dùng một phiếu ưu đãi hoặc đổi điểm giảm tiền hàng.</p>
      </div>
      <div className="category-bar" aria-label="Lọc ưu đãi">
        {filters.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className="category-chip" aria-pressed={filter === id} onClick={() => setFilter(id)}><Icon size={17} /> {label}</button>
        ))}
      </div>
      {shown.length ? (
        <div className="offer-grid">
          {shown.map((offer) => <CouponCard key={offer.code} offer={offer} snapshot={snapshot} {...actions} />)}
        </div>
      ) : <EmptyState title={filter === "active" ? "Chưa kích hoạt phiếu nào" : "Chưa lưu ưu đãi nào"} detail="Mở danh sách để chọn phiếu cho lần mua tiếp theo." action={<button className="button button-outline" type="button" onClick={() => setFilter("all")}>Xem ưu đãi</button>} />}
    </section>
  );
}

function RewardsProgressCard({ points, demo, loading, signIn, onMember, onRedeem }: {
  points: number | undefined;
  demo: boolean;
  loading: boolean;
  signIn: string;
  onMember: () => void;
  onRedeem: (offer: Offer) => void;
}) {
  const showBalance = points !== undefined;
  const next = nextPointReward(points ?? 0);

  return (
    <article className="rewards-card" aria-labelledby="rewards-balance">
      <div className="rewards-progress">
        <div className="rewards-balance">
          <div>
            <h2 id="rewards-balance">{showBalance ? "Điểm của bạn trên web" : "Mức đổi điểm đầu tiên"}</h2>
            <p className="rewards-number">
              <strong>{formatNumber(points ?? pointRewards[0].pointsCost)}</strong>
              <span>{demo && showBalance ? "điểm mẫu" : "điểm"}</span>
            </p>
          </div>
        </div>
        {showBalance && <progress className="rewards-meter" value={Math.min(points, next.pointsCost)} max={next.pointsCost}
          aria-label={`Tiến độ đổi mức giảm ${next.percent}%`}
          aria-valuetext={`${formatNumber(points)} điểm, mốc ${formatNumber(next.pointsCost)} điểm`} />}
        <div className="rewards-status">
          <p role="status">
            {loading ? "Đang kiểm tra đăng nhập…" : !showBalance ? "Đăng nhập để xem số dư và đổi điểm." : points >= next.pointsCost
              ? <>Bạn đủ điểm để chọn cả ba mức giảm.</>
              : <>Còn <strong>{formatNumber(next.pointsCost - points)} điểm</strong> để đổi mức giảm {next.percent}%.</>}
          </p>
        </div>
      </div>

      <div className="rewards-card-details">
        <h3>Đổi điểm giảm tiền hàng</h3>
        <ul className="reward-options">
          {pointRewards.map((reward) => (
            <li key={reward.code}>
              <span><strong>Giảm {reward.percent}%</strong> · {formatNumber(reward.pointsCost)} điểm</span>
              {showBalance && (points >= reward.pointsCost
                ? <button type="button" className="button button-outline" aria-label={reward.title} onClick={() => onRedeem(reward)}>Dùng điểm</button>
                : <LockKeyhole size={18} aria-label="Chưa đủ điểm" role="img" />)}
            </li>
          ))}
        </ul>
        {!loading && (
          <div className="rewards-actions">
            {!showBalance ? (
              <>
                <a className="button button-primary" href="#dang-ky"><UserRoundPlus size={18} aria-hidden="true" /> Đăng ký thành viên</a>
                <a className="button button-outline" href={signIn} target="_top"><LogIn size={18} aria-hidden="true" /> Đăng nhập</a>
              </>
            ) : (
              <>
                <button type="button" className="button button-primary" aria-haspopup="dialog" onClick={onMember}><QrCode size={18} aria-hidden="true" /> Mở thẻ QR</button>
                <a className="button button-outline" href="#uu-dai"><Gift size={18} aria-hidden="true" /> Xem ưu đãi</a>
              </>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export function Rewards({ snapshot, loading, signIn, onMember, onRedeem }: { snapshot: MarketSnapshot; loading: boolean; signIn: string; onMember: () => void; onRedeem: (offer: Offer) => void }) {
  const { member, demo, points, orders } = snapshot;
  const showPoints = !loading && !!member;
  const transactions = showPoints ? orders.flatMap((order) => {
    const entries: { id: string; label: string; at: string; amount: number; href?: string }[] = [];
    const href = "#don-hang/" + order.id;
    const spent = order.quote.pointsRedeemed ?? 0;
    if (spent) {
      entries.push({ id: order.id, href, label: "Đổi điểm", at: order.createdAt, amount: -spent });
      if (order.status === "cancelled") entries.push({ id: order.id, href, label: "Hoàn điểm", at: order.updatedAt, amount: spent });
    }
    if (order.pointsEarned) entries.push({ id: order.id, href, label: "Tích điểm", at: order.updatedAt, amount: order.pointsEarned });
    return entries;
  }).concat(snapshot.referralCredits.map((credit) => ({
    id: "referral-" + credit.id, label: "Giới thiệu thành viên", at: credit.createdAt, amount: credit.points,
  }))).sort((a, b) => b.at.localeCompare(a.at)) : [];

  return (
    <section className="page-section rewards-page">
      <div className="section-heading rewards-heading">
        <h1>Tích điểm</h1>
        <a className="button button-outline" href="#the-le-tich-diem"><FileText size={17} aria-hidden="true" /> Xem thể lệ</a>
      </div>
      <div className="rewards-grid">
        <RewardsProgressCard points={showPoints ? points : undefined} demo={demo} loading={loading} signIn={signIn} onMember={onMember} onRedeem={onRedeem} />
        <div className="rewards-sidebar">
          <ReferralInvite key={member?.referralCode} code={member?.referralCode} loading={loading} signIn={signIn} />
          <article className="panel rewards-rules">
            <h2>Tích điểm mua hàng</h2>
            <div><span className="feature-icon"><Coins size={21} /></span><p><strong>{formatMoney(POINTS_SPEND)} tiền hàng = 1 điểm</strong><br />Điểm tính trên tiền hàng sau giảm giá.</p></div>
            <div><span className="feature-icon"><Package size={20} /></span><p><strong>Cộng điểm khi đơn hoàn tất</strong><br />Xem trạng thái từng đơn trong mục Đơn hàng.</p></div>
          </article>
        </div>
      </div>
      {showPoints && (
        <article className="panel history-panel">
          <div className="section-heading"><h2>Hoạt động gần đây</h2><a className="text-button underlined" href="#don-hang">Xem đơn hàng</a></div>
          {demo || transactions.length > 0 ? (
            <ul className="history-list">
              {transactions.map(({ id, label, at, amount, href }) => (
                <li key={id + label}><span className="feature-icon"><BadgeCheck size={19} /></span><div>{href ? <a href={href}>{label} · {id}</a> : <b>{label}</b>}<small>{formatDate(at)}</small></div><strong>{amount > 0 ? "+" : "−"}{formatNumber(Math.abs(amount))} điểm</strong></li>
              ))}
              {demo && <li><span className="feature-icon"><Star size={19} /></span><div><b>Điểm có sẵn để trải nghiệm</b><small>Dữ liệu mẫu</small></div><strong>+{formatNumber(DEMO_POINTS)} điểm</strong></li>}
            </ul>
          ) : <p className="muted">Điểm từ đơn hoàn tất và từ những lần giới thiệu thành công sẽ xuất hiện ở đây.</p>}
        </article>
      )}
    </section>
  );
}

export function Orders({ snapshot, selected, justPlaced, loading, onComplete, pending, error, onReceipt, onNotifications, orderNotifications }: {
  snapshot: MarketSnapshot; selected: string; justPlaced: boolean; loading: boolean;
  onComplete: (order: CustomerOrder) => void; pending: string; error: string;
  onReceipt: () => void; onNotifications: () => void; orderNotifications: boolean;
}) {
  const order = snapshot.orders.find(({ id }) => id === selected);

  return (
    <section className="page-section orders-page">
      <div className="section-heading"><div><h1>Đơn hàng của tôi</h1><p>{snapshot.member ? "Tra cứu trạng thái, điểm thưởng và phiếu mua hàng." : "Theo dõi các đơn bạn đã đặt trên thiết bị này."}</p></div></div>
      {justPlaced && order?.status === "new" && (
        <div className="panel order-confirmation">
          <span className="feature-icon"><CircleCheck size={23} aria-hidden="true" /></span>
          <div role="status">
            <h2>{snapshot.demo ? "Đã lưu đơn thử" : "Đã gửi đơn hàng"}</h2>
            <p>{order.id} · {formatMoney(order.quote.total)}</p>
          </div>
          <a className="button button-outline" href="#cua-hang">Mua tiếp</a>
        </div>
      )}
      {loading ? <p role="status" className="loading-panel">Đang tải đơn hàng…</p> : snapshot.orders.length ? (
        <div className="orders-layout">
          {order && (
            <article className="panel order-detail">
              <div className="order-detail-heading"><span className="feature-icon"><ClipboardList size={23} /></span><div><h2>{order.id}</h2><p>{formatDate(order.createdAt)}</p></div><span className={"order-status status-" + order.status}>{orderStatus(order)}</span></div>
              {order.status !== "cancelled" && <ol className="order-progress" aria-label="Tiến trình đơn hàng">
                {(["new", "confirmed", "ready", "completed"] as const).map((step, index, steps) => (
                  <li key={step} data-done={index < steps.findIndex(value => value === order.status)} aria-current={order.status === step ? "step" : undefined}>
                    <span className="progress-mark" aria-hidden="true"><Check size={12} /></span>
                    {step === "new" ? "Đã đặt" : orderStatus({ ...order, status: step })}
                  </li>
                ))}
              </ol>}
              <p className="order-method">{order.delivery === "delivery" ? <Truck size={19} /> : <Store size={19} />}{order.delivery === "delivery" ? "Giao tận nơi" : "Nhận tại cửa hàng"}</p>
              <ul className="receipt-lines">
                {order.quote.lines.map((line) => <li key={line.id}><span>{line.quantity} × {line.name}</span><b>{formatMoney(line.price * line.quantity)}</b></li>)}
              </ul>
              <Totals quote={order.quote} />
              {order.status === "cancelled" && !!order.quote.pointsRedeemed && <div className="points-note"><CircleCheck size={19} /> Đã hoàn {formatNumber(order.quote.pointsRedeemed)} điểm vào tài khoản.</div>}
              {snapshot.member && order.status === "completed" && <div className="points-note"><CircleCheck size={19} /> Đã cộng {order.pointsEarned} điểm vào tài khoản.</div>}
              {order.status === "completed" && <button className="button button-primary" type="button" onClick={onReceipt}><ReceiptText size={17} /> Xem phiếu mua hàng</button>}
              {snapshot.member && order.status !== "completed" && order.status !== "cancelled" && <>
                <div className="points-note"><Star size={19} /> Nhận {order.quote.points} điểm khi đơn hoàn tất.</div>
                {!orderNotifications && <button className="button button-outline" type="button" onClick={onNotifications}><Bell size={17} /> Báo trạng thái đơn</button>}
              </>}
              {snapshot.member && snapshot.demo && order.status === "new" && <button className="button button-outline" type="button" disabled={pending === order.id} onClick={() => onComplete(order)}>{pending === order.id ? "Đang cập nhật…" : "Mô phỏng hoàn tất đơn"}</button>}
              {error && <p className="field-error" role="alert">{error}</p>}
            </article>
          )}
          <div className="panel orders-list" aria-label="Các đơn hàng">
            {snapshot.orders.map((item) => (
              <a className={"order-entry" + (order?.id === item.id ? " order-current" : "")} href={"#don-hang/" + item.id} key={item.id} aria-current={order?.id === item.id ? "page" : undefined}>
                <span className="feature-icon"><ShoppingBag size={20} /></span><span><b>{item.id}</b><small>{formatDate(item.createdAt)} · {orderStatus(item)}</small></span><ChevronRight size={17} aria-hidden="true" />
              </a>
            ))}
          </div>
          {!order && <div className="panel order-placeholder"><EmptyState title={selected ? "Không tìm thấy đơn hàng" : "Chọn một đơn hàng"} detail="Mở đơn hàng trong danh sách để xem chi tiết." /></div>}
        </div>
      ) : <EmptyState title="Bạn chưa có đơn hàng" detail={snapshot.member ? "Đơn hàng của bạn sẽ xuất hiện ở đây sau khi đặt." : "Đơn đầu tiên bạn đặt trên thiết bị này sẽ xuất hiện ở đây."} action={<a className="button button-primary" href="#cua-hang">Mua sắm ngay</a>} />}
    </section>
  );
}
