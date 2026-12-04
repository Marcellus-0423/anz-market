"use client";

import {
  BadgeCheck, Bell, Bookmark, Check, ChevronRight, CircleCheck, ClipboardList, Coins, Croissant, FileText,
  Gift, LayoutGrid, Leaf, LockKeyhole, LogIn, Milk, Package, Plus, QrCode, ReceiptText, Search, ShoppingBag, Star, Store, Ticket, Truck, UserRoundPlus, X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  categories, DEMO_POINTS, formatDate, formatMoney, formatNumber, normalizeSearch, offers, orderStatus, POINTS_GOAL,
  POINTS_SPEND, products, type Category, type CustomerOrder, type MarketSnapshot, type Offer, type Product,
} from "../lib/market";
import { MemberOverview } from "./market-member";
import { EmptyState, PointsProgress, ProductArt, ProductMeasurement, Totals } from "./market-ui";

type ProductActions = { onProduct: (product: Product) => void; onAdd: (product: Product) => void };
type OfferActions = { onActivate: (offer: Offer) => void; onSave: (offer: Offer) => void; onUse: (offer: Offer) => void; pending: string };

export const offerIcons = { leaf: Leaf, truck: Truck, gift: Gift };
const categoryIcons = { all: LayoutGrid, produce: Leaf, drinks: Milk, bakery: Croissant, pantry: Package };

export function Home({ snapshot, loading, onMember, onProduct, onAdd, ...offerActions }: {
  snapshot: MarketSnapshot; loading: boolean; onMember: () => void;
} & ProductActions & OfferActions) {
  return (
    <>
      <div className="home-member-grid">
        <MemberOverview snapshot={snapshot} loading={loading} onCard={onMember} />
        <section className="home-coupons" aria-labelledby="home-coupons-title">
          <div className="section-heading">
            <h2 id="home-coupons-title">Phiếu ưu đãi</h2>
            <a className="text-button underlined" href="#uu-dai">Xem tất cả</a>
          </div>
          <div className="coupon-rail">
            {offers.map((offer) => <CouponCard key={offer.code} offer={offer} snapshot={snapshot} compact {...offerActions} />)}
          </div>
        </section>
      </div>
      <section className="hero">
        <img className="hero-photo" src="/market/hero.webp" alt="" fetchPriority="high" width={1536} height={1024} />
        <div className="hero-content">
          <h1>Đi chợ tiện.<br /><em>Tích điểm vui.</em></h1>
          <p>Chọn món bạn cần, đặt hàng dễ dàng và tích điểm qua mỗi đơn mua sắm.</p>
          <div className="hero-actions">
            <a className="button button-accent" href="#cua-hang"><ShoppingBag size={18} /> Mua sắm ngay</a>
            <a className="button button-light-outline hero-points" href="#tich-diem">{snapshot.member ? "Xem điểm của tôi" : "Xem cách tích điểm"}</a>
          </div>
        </div>
      </section>

      <Catalog featured onProduct={onProduct} onAdd={onAdd} />
    </>
  );
}

export function Catalog({ onProduct, onAdd, featured = false, focusSearch = 0 }: ProductActions & { featured?: boolean; focusSearch?: number }) {
  const [category, setCategory] = useState<Category>("all");
  const [search, setSearch] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const searchTerm = normalizeSearch(search);
  const matches = products.filter((product) => (category === "all" || product.category === category)
    && normalizeSearch(product.name).includes(searchTerm));
  const shown = featured && category === "all" ? matches.slice(0, 4) : matches;

  useEffect(() => {
    if (focusSearch) input.current?.focus();
  }, [focusSearch]);

  const filterBar = (
    <div className="category-bar" aria-label="Danh mục sản phẩm">
      {categories.map(({ id, name }) => {
        const Icon = categoryIcons[id];
        return <button type="button" className="category-chip" key={id} aria-pressed={category === id} onClick={() => setCategory(id)}><Icon size={17} />{name}</button>;
      })}
    </div>
  );

  return (
    <section className={featured ? "catalog featured-catalog" : "catalog page-section"} aria-labelledby="catalog-title">
      {featured ? (
        <div className="section-heading">
          <h2 id="catalog-title">Gợi ý cho giỏ hàng</h2>
          <a className="text-button underlined" href="#cua-hang">Xem tất cả</a>
        </div>
      ) : (
        <div className="section-heading catalog-heading">
          <div><h1 id="catalog-title">Cửa hàng</h1><p>Tìm món bạn cần rồi thêm vào giỏ hàng.</p></div>
          <div className="search-field">
            <Search size={20} aria-hidden="true" />
            <input ref={input} type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm sản phẩm" aria-label="Tìm sản phẩm" />
            {search && <button className="icon-button" type="button" aria-label="Xóa tìm kiếm" onClick={() => { setSearch(""); input.current?.focus(); }}><X size={17} /></button>}
          </div>
        </div>
      )}
      {filterBar}
      {shown.length ? (
        <div className="product-grid">
          {shown.map((product) => (
            <article className="product-card" key={product.id}>
              <button type="button" className="product-link" onClick={() => onProduct(product)} aria-label={"Xem " + product.name} aria-describedby={"product-measurement-" + product.id}>
                <ProductArt photo={product.photo} />
                {product.before && <span className="product-sale">−{Math.round(100 * (product.before - product.price) / product.before)}%</span>}
                <span className="product-info">
                  <strong>{product.name}</strong>
                  <ProductMeasurement product={product} id={"product-measurement-" + product.id} />
                </span>
              </button>
              <div className="product-bottom">
                <div className="product-prices"><strong>{formatMoney(product.price)}</strong>{product.before && <del>{formatMoney(product.before)}</del>}</div>
                <button className="add-button" type="button" onClick={() => onAdd(product)} aria-label={"Thêm " + product.name + " vào giỏ hàng"}><Plus size={22} strokeWidth={2} /></button>
              </div>
            </article>
          ))}
        </div>
      ) : <EmptyState title="Chưa tìm thấy sản phẩm" detail="Thử tên sản phẩm khác hoặc xem tất cả danh mục." icon="search" action={<button className="button button-outline" onClick={() => { setSearch(""); setCategory("all"); }}>Xem tất cả sản phẩm</button>} />}
    </section>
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
        {locked ? <a className="button button-outline coupon-activate" href="#tich-diem"><LockKeyhole size={15} /> Mở khóa bằng điểm</a> : <button
          className={"button coupon-activate " + (active ? "coupon-activated" : "button-primary")}
          type="button"
          aria-pressed={active}
          aria-label={(active ? "Tắt phiếu " : "Kích hoạt ") + offer.code}
          disabled={pending === offer.code}
          onClick={() => onActivate(offer)}
        >{active ? <><Check size={16} /> Đã kích hoạt</> : "Kích hoạt"}</button>}
        {!compact && !locked && <button className="text-button underlined coupon-use" type="button" onClick={() => onUse(offer)}>Dùng mã</button>}
      </div>
    </article>
  );
}

export function Offers({ snapshot, ...actions }: { snapshot: MarketSnapshot } & OfferActions) {
  const [filter, setFilter] = useState<"all" | "active" | "saved">("all");
  const filters = [
    { id: "all", label: "Tất cả", icon: Ticket },
    { id: "active", label: "Đã kích hoạt (" + snapshot.activatedOffers.length + ")", icon: Check },
    { id: "saved", label: "Đã lưu (" + snapshot.savedOffers.length + ")", icon: Bookmark },
  ] as const;
  const shown = filter === "all" ? offers : offers.filter(({ code }) =>
    (filter === "active" ? snapshot.activatedOffers : snapshot.savedOffers).includes(code));

  return (
    <section className="page-section">
      <div className="section-heading"><div><h1>Phiếu ưu đãi</h1><p>Kích hoạt phiếu bạn muốn dùng. Khi đặt hàng, ANZ chọn phiếu đã kích hoạt giúp bạn tiết kiệm nhất.</p></div></div>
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

export function Rewards({ snapshot, loading, signIn, onMember }: { snapshot: MarketSnapshot; loading: boolean; signIn: string; onMember: () => void }) {
  const { member, demo, points, orders } = snapshot;
  const showPoints = !loading && !!member;
  const transactions = showPoints ? orders.filter((order) => order.status === "completed" && order.pointsEarned > 0)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : [];

  return (
    <section className="page-section">
      <div className="section-heading rewards-heading">
        <h1>Tích điểm</h1>
        <a className="button button-outline" href="#the-le-tich-diem"><FileText size={17} /> Xem thể lệ</a>
      </div>
      <div className="rewards-grid">
        <article className="rewards-card">
          <div className="feature-title"><span className="feature-icon"><Star size={24} /></span><h2>{showPoints ? "Điểm của bạn" : "Điểm thành viên"}</h2></div>
          {loading ? <p className="rewards-message" role="status">Đang kiểm tra đăng nhập…</p> : member ? (
            <>
              <div className="rewards-number">{formatNumber(points)}<span>{demo ? " điểm mẫu" : " điểm"}</span></div>
              <PointsProgress points={points} />
              <div className="rewards-actions">
                <button type="button" className="button button-accent" onClick={onMember}><QrCode size={18} /> Mở thẻ</button>
                <a className="button button-light-outline" href="#uu-dai"><Gift size={18} /> Xem ưu đãi</a>
              </div>
            </>
          ) : (
            <>
              <p className="rewards-message">Tham gia chương trình để tích điểm. Đăng nhập để xem số dư và lịch sử của bạn.</p>
              <div className="rewards-actions">
                <a className="button button-accent" href="#dang-ky"><UserRoundPlus size={18} /> Đăng ký thành viên</a>
                <a className="button button-light-outline" href={signIn} target="_top"><LogIn size={18} /> Đăng nhập</a>
              </div>
            </>
          )}
        </article>
        <article className="panel rewards-rules">
          <h2>Cách tích điểm</h2>
          <div><span className="feature-icon"><Coins size={21} /></span><p><strong>{formatMoney(POINTS_SPEND)} tiền hàng = 1 điểm</strong><br />Điểm tính trên tiền hàng sau giảm giá.</p></div>
          <div><span className="feature-icon"><Package size={20} /></span><p><strong>Cộng điểm khi đơn hoàn tất</strong><br />Xem trạng thái từng đơn trong mục Đơn hàng.</p></div>
          <div><span className="feature-icon"><Gift size={22} /></span><p><strong>Mốc {POINTS_GOAL} điểm</strong><br />Mở khóa mã ANZ500 cho đơn đủ điều kiện.</p></div>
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

export function Orders({ snapshot, selected, loading, onAccount, onComplete, pending, error, onReceipt, onNotifications, orderNotifications }: {
  snapshot: MarketSnapshot; selected: string; loading: boolean; onAccount: () => void;
  onComplete: (order: CustomerOrder) => void; pending: string; error: string;
  onReceipt: () => void; onNotifications: () => void; orderNotifications: boolean;
}) {
  const order = snapshot.orders.find(({ id }) => id === selected);

  return (
    <section className="page-section orders-page">
      <div className="section-heading"><div><h1>Đơn hàng của tôi</h1><p>Tra cứu trạng thái, điểm thưởng và phiếu mua hàng.</p></div></div>
      {loading ? <p role="status" className="loading-panel">Đang tải đơn hàng…</p> : snapshot.orders.length ? (
        <div className="orders-layout">
          <div className="panel orders-list" aria-label="Các đơn hàng">
            {snapshot.orders.map((item) => (
              <a className={"order-entry" + (order?.id === item.id ? " order-current" : "")} href={"#don-hang/" + item.id} key={item.id} aria-current={order?.id === item.id ? "page" : undefined}>
                <span className="feature-icon"><ShoppingBag size={20} /></span><span><b>{item.id}</b><small>{formatDate(item.createdAt)} · {orderStatus(item)}</small></span><ChevronRight size={17} aria-hidden="true" />
              </a>
            ))}
          </div>
          {order ? (
            <article className="panel order-detail">
              <div className="order-detail-heading"><span className="feature-icon"><ClipboardList size={23} /></span><div><h2>{order.id}</h2><p>{formatDate(order.createdAt)}</p></div><span className={"order-status status-" + order.status}>{orderStatus(order)}</span></div>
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
          ) : <div className="panel"><EmptyState title={selected ? "Không tìm thấy đơn hàng" : "Chọn một đơn hàng"} detail="Mở đơn hàng trong danh sách để xem chi tiết." /></div>}
        </div>
      ) : <EmptyState title={snapshot.member ? "Bạn chưa có đơn hàng" : "Đăng nhập để xem đơn hàng"} detail={snapshot.member ? "Đơn hàng của bạn sẽ xuất hiện ở đây sau khi đặt." : "Đơn hàng và điểm thưởng được lưu theo tài khoản."} action={snapshot.member ? <a className="button button-primary" href="#cua-hang">Mua sắm ngay</a> : <button className="button button-primary" onClick={onAccount}>Đăng nhập</button>} />}
    </section>
  );
}
