"use client";

import {
  BadgeCheck, Bell, Bookmark, Check, ChevronRight, CircleCheck, ClipboardList, Coins, FileText,
  Gift, Leaf, LockKeyhole, LogIn, Package, QrCode, ReceiptText, ShoppingBag, Star, Store, Ticket, Trophy, Truck, UserRoundPlus,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState, type ReactNode } from "react";
import {
  DEMO_POINTS, formatDate, formatMoney, formatNumber, hasFreshProduce, memberOffer, offers, orderStatus, POINTS_GOAL, POINTS_SPEND, produceOffer,
  type CustomerOrder, type MarketSnapshot, type Offer,
} from "../lib/market";
import { Catalog, type ProductActions } from "./market-catalog";
import { MemberOverview } from "./market-member";
import { EmptyState, Totals } from "./market-ui";

type OfferActions = { onActivate: (offer: Offer) => void; onSave: (offer: Offer) => void; onUse: (offer: Offer) => void; pending: string };
export const offerIcons = { leaf: Leaf, truck: Truck, gift: Gift };

export function Home({ snapshot, loading, phoneAction, onMember, onClearSearch, cart, favorites, onFavorite, onProduct, onAdd, onQuantity, ...offerActions }: {
  snapshot: MarketSnapshot; loading: boolean; phoneAction: ReactNode; onMember: () => void; onClearSearch: () => void;
} & ProductActions & OfferActions) {
  return (
    <>
      <h1 className="visually-hidden">ANZ MARKET</h1>
      <div className="storefront-intro">
        <MemberOverview snapshot={snapshot} loading={loading} onCard={onMember} />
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
  const locked = offer.code === "ANZ500" && (!snapshot.member || snapshot.points < POINTS_GOAL);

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
        {locked ? <a className="button button-outline coupon-activate" href="#tich-diem"><LockKeyhole size={15} /> Mở khóa bằng điểm</a> : (
          <>
            <button type="button" className="button button-primary coupon-use" aria-haspopup="dialog" onClick={() => onUse(offer)}>
              <QrCode size={18} aria-hidden="true" /> Dùng mã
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
        <p>Chọn “Dùng mã” để mở mã quét tại quầy. Khi mua trên web, bạn có thể chọn một mã cho đơn hàng.</p>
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

const rewardLevels = [0, Math.round(POINTS_GOAL / 3), Math.round(2 * POINTS_GOAL / 3), POINTS_GOAL];

function RewardsProgressCard({ points, demo, loading, signIn, onMember }: {
  points: number | undefined;
  demo: boolean;
  loading: boolean;
  signIn: string;
  onMember: () => void;
}) {
  const showBalance = points !== undefined;
  const progress = Math.min(points ?? 0, POINTS_GOAL);
  const level = showBalance ? rewardLevels.filter((threshold) => progress >= threshold).length : 0;
  const nextThreshold = rewardLevels[level];
  const offerUnlocked = progress === POINTS_GOAL;
  const offerStatus = offerUnlocked
    ? "Đã mở khóa"
    : showBalance && nextThreshold < POINTS_GOAL
      ? "Còn " + formatNumber(POINTS_GOAL - progress) + " điểm"
      : "Mốc " + formatNumber(POINTS_GOAL) + " điểm";

  return (
    <article className="rewards-card" aria-labelledby="rewards-balance">
      <div className="rewards-progress">
        <div className="rewards-balance">
          <div>
            <h2 id="rewards-balance">{showBalance ? "Điểm của bạn" : "Mốc mở khóa ưu đãi"}</h2>
            <p className="rewards-number">
              <strong>{formatNumber(points ?? POINTS_GOAL)}</strong>
              <span>{demo && showBalance ? "điểm mẫu" : "điểm"}</span>
            </p>
          </div>
          <span className="rewards-level" aria-hidden={!showBalance}>
            <Trophy size={21} aria-hidden="true" />
            {showBalance && <>Cấp {level}</>}
          </span>
        </div>

        <div className="rewards-track">
          <progress
            value={progress}
            max={POINTS_GOAL}
            aria-hidden={!showBalance}
            aria-label="Tiến độ mở khóa ưu đãi"
            aria-valuetext={formatNumber(progress) + " trên " + formatNumber(POINTS_GOAL) + " điểm"}
          />
          <ol className="rewards-milestones" role="list" aria-label="Các cấp tích điểm">
            {rewardLevels.map((threshold, index) => {
              const reached = index < level;
              return (
                <li key={threshold} role="listitem" data-reached={reached} aria-current={index + 1 === level ? "step" : undefined}>
                  <span className="rewards-marker" aria-hidden="true">
                    {threshold === POINTS_GOAL ? <Gift size={17} /> : reached ? <Check size={17} /> : <span />}
                  </span>
                  <span className="visually-hidden">Cấp {index + 1}, </span>
                  <span className="rewards-milestone-value">{formatNumber(threshold)}</span>
                  <span className="visually-hidden"> điểm{reached ? ", đã đạt" : ""}</span>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="rewards-status">
          <p role="status">
            {loading ? "Đang kiểm tra đăng nhập…" : !showBalance ? "Đăng nhập để xem tiến độ của bạn." : offerUnlocked
              ? "Bạn đã đạt cấp cao nhất!"
              : <>Còn <strong>{formatNumber(nextThreshold - progress)} điểm</strong> để lên cấp {level + 1}.</>}
          </p>
          {showBalance && <span aria-hidden="true">{Math.floor(100 * progress / POINTS_GOAL)}%</span>}
        </div>
      </div>

      <div className="rewards-card-details">
        <div className="rewards-prize" data-unlocked={offerUnlocked}>
          <span className="rewards-prize-icon"><Ticket size={22} aria-hidden="true" /></span>
          <div>
            <h3>Phiếu giảm {formatMoney(memberOffer.discount)}</h3>
            <p>{memberOffer.code} · Đơn từ {formatMoney(memberOffer.minimum)}</p>
          </div>
          <span className="rewards-prize-state">
            {offerUnlocked ? <Check size={15} aria-hidden="true" /> : <LockKeyhole size={15} aria-hidden="true" />}
            {offerStatus}
          </span>
        </div>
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

export function Rewards({ snapshot, loading, signIn, onMember }: { snapshot: MarketSnapshot; loading: boolean; signIn: string; onMember: () => void }) {
  const { member, demo, points, orders } = snapshot;
  const showPoints = !loading && !!member;
  const transactions = showPoints ? orders.filter((order) => order.status === "completed" && order.pointsEarned > 0)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : [];

  return (
    <section className="page-section rewards-page">
      <div className="section-heading rewards-heading">
        <h1>Tích điểm</h1>
        <a className="button button-outline" href="#the-le-tich-diem"><FileText size={17} aria-hidden="true" /> Xem thể lệ</a>
      </div>
      <div className="rewards-grid">
        <RewardsProgressCard points={showPoints ? points : undefined} demo={demo} loading={loading} signIn={signIn} onMember={onMember} />
        <article className="panel rewards-rules">
          <h2>Cách tích điểm</h2>
          <div><span className="feature-icon"><Coins size={21} /></span><p><strong>{formatMoney(POINTS_SPEND)} tiền hàng = 1 điểm</strong><br />Điểm tính trên tiền hàng sau giảm giá.</p></div>
          <div><span className="feature-icon"><Package size={20} /></span><p><strong>Cộng điểm khi đơn hoàn tất</strong><br />Xem trạng thái từng đơn trong mục Đơn hàng.</p></div>
        </article>
      </div>
      {showPoints && (
        <article className="panel history-panel">
          <div className="section-heading"><h2>Hoạt động gần đây</h2><a className="text-button underlined" href="#don-hang">Xem đơn hàng</a></div>
          {demo || transactions.length > 0 ? (
            <ul className="history-list">
              {transactions.map((order) => (
                <li key={order.id}><span className="feature-icon"><BadgeCheck size={19} /></span><div><a href={"#don-hang/" + order.id}>Đơn hàng {order.id}</a><small>{formatDate(order.updatedAt)}</small></div><strong>+{formatNumber(order.pointsEarned)} điểm</strong></li>
              ))}
              {demo && <li><span className="feature-icon"><Star size={19} /></span><div><b>Điểm có sẵn để trải nghiệm</b><small>Dữ liệu mẫu</small></div><strong>+{formatNumber(DEMO_POINTS)} điểm</strong></li>}
            </ul>
          ) : <p className="muted">Bạn sẽ thấy điểm tích lũy khi đơn hàng đầu tiên hoàn tất.</p>}
        </article>
      )}
    </section>
  );
}

export function Orders({ snapshot, selected, justPlaced, loading, onAccount, onComplete, pending, error, onReceipt, onNotifications, orderNotifications }: {
  snapshot: MarketSnapshot; selected: string; justPlaced: boolean; loading: boolean; onAccount: () => void;
  onComplete: (order: CustomerOrder) => void; pending: string; error: string;
  onReceipt: () => void; onNotifications: () => void; orderNotifications: boolean;
}) {
  const order = snapshot.orders.find(({ id }) => id === selected);

  return (
    <section className="page-section orders-page">
      <div className="section-heading"><div><h1>Đơn hàng của tôi</h1><p>Tra cứu trạng thái, điểm thưởng và phiếu mua hàng.</p></div></div>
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
              {order.status === "completed" && <div className="points-note"><CircleCheck size={19} /> Đã cộng {order.pointsEarned} điểm vào tài khoản.</div>}
              {order.status === "completed" && <button className="button button-primary" type="button" onClick={onReceipt}><ReceiptText size={17} /> Xem phiếu mua hàng</button>}
              {order.status !== "completed" && order.status !== "cancelled" && <div className="points-note"><Star size={19} /> Nhận {order.quote.points} điểm khi đơn hoàn tất.</div>}
              {!orderNotifications && order.status !== "completed" && order.status !== "cancelled" && <button className="button button-outline" type="button" onClick={onNotifications}><Bell size={17} /> Báo trạng thái đơn</button>}
              {snapshot.demo && order.status === "new" && <button className="button button-outline" type="button" disabled={pending === order.id} onClick={() => onComplete(order)}>{pending === order.id ? "Đang cập nhật…" : "Mô phỏng hoàn tất đơn"}</button>}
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
      ) : <EmptyState title={snapshot.member ? "Bạn chưa có đơn hàng" : "Đăng nhập để xem đơn hàng"} detail={snapshot.member ? "Đơn hàng của bạn sẽ xuất hiện ở đây sau khi đặt." : "Đơn hàng và điểm thưởng được lưu theo tài khoản."} action={snapshot.member ? <a className="button button-primary" href="#cua-hang">Mua sắm ngay</a> : <button className="button button-primary" onClick={onAccount}>Đăng nhập</button>} />}
    </section>
  );
}
