"use client";

import {
  Baby, Check, ChevronDown, Coffee, Cookie, CookingPot, CupSoda, Heart, HeartPulse, LayoutGrid, NotebookPen,
  PawPrint, PlugZap, Scroll, SlidersHorizontal, SoapDispenserDroplet, Sparkles, SprayCan, Tag, ToyBrick, Wheat, Wine,
  type LucideIcon,
} from "lucide-react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  categoryGroups, formatMoney, formatNumber, formatProductSize, normalizeSearch, products,
  type Cart, type Product,
} from "../lib/market";
import { hasSharedProductName, searchProducts } from "../lib/market-search";
import { EmptyState, ProductArt, ProductMeasurement, Quantity } from "./market-ui";

export type ProductActions = {
  cart: Cart;
  favorites: ReadonlySet<string> | null;
  onFavorite: (id: string, saved: boolean) => void;
  onProduct: (product: Product) => void;
  onAdd: (product: Product) => void;
  onQuantity: (id: string, quantity: number) => void;
};

const subcategoryIcons: Record<typeof categoryGroups[number]["children"][number]["id"], LucideIcon> = {
  food: Wheat,
  snacks: Cookie,
  drinks: CupSoda,
  coffee: Coffee,
  alcohol: Wine,
  care: SoapDispenserDroplet,
  beauty: Sparkles,
  health: HeartPulse,
  home: CookingPot,
  cleaning: SprayCan,
  paper: Scroll,
  electronics: PlugZap,
  stationery: NotebookPen,
  baby: Baby,
  toys: ToyBrick,
  pet: PawPrint,
};

const FEATURED_PRODUCT_LIMIT = 12;
const discounted = products.filter((product) => product.before);
const arrivals = products.filter((product) => product.newArrival);
const sectionCounts = new Map<Product["category"], number>();
for (const { category } of products) {
  sectionCounts.set(category, (sectionCounts.get(category) ?? 0) + 1);
}

const groups = categoryGroups.flatMap(({ id, name, children }) => {
  const subcategories = children.map((child) => ({
    ...child,
    count: child.sections.reduce((total, section) => total + (sectionCounts.get(section) ?? 0), 0),
  })).filter((child) => child.count > 0);
  return subcategories.length ? [{
    id,
    name,
    subcategories,
    sections: subcategories.flatMap(({ sections }) => [...sections]),
    count: subcategories.reduce((total, child) => total + child.count, 0),
  }] : [];
});
type CatalogGroup = typeof groups[number];

const PAGE_SIZE = 24;

function CategoryMenu({ group, subcategory, onClearSearch, featured }: {
  group?: CatalogGroup; subcategory?: string; onClearSearch: () => void; featured: boolean;
}) {
  const rail = useRef<HTMLElement>(null);
  const groupId = group?.id;

  useEffect(() => {
    const container = rail.current;
    const active = container?.querySelector(".aisle[aria-current]");
    if (!container || !active) return;
    const card = active.getBoundingClientRect();
    const bounds = container.getBoundingClientRect();
    if (card.left < bounds.left || card.right > bounds.right) {
      container.scrollLeft += card.left - bounds.left - parseFloat(getComputedStyle(container).paddingLeft);
    }
  }, [groupId]);

  return (
    <section className="aisles" aria-labelledby="aisle-heading">
      <div className="shelf-heading">
        <h2 id="aisle-heading">Danh mục</h2>
        <a className="section-link" href="#cua-hang" onClick={onClearSearch}>{featured ? "Xem cửa hàng" : "Tất cả danh mục"}</a>
      </div>
      <nav className="aisle-grid" ref={rail} aria-label="Danh mục chính">
        {groups.map(({ id, name, count }) => (
          <a key={id} className="aisle" data-category={id} href={"#cua-hang/" + id}
            aria-current={groupId === id ? "true" : undefined} onClick={onClearSearch}>
            <img className="aisle-image" src={`/market/categories/${id}.webp`} alt="" width={600} height={400} decoding="async" />
            <span className="aisle-label"><strong>{name}</strong><small>{formatNumber(count)} sản phẩm</small></span>
            {groupId === id && <span className="aisle-check" aria-hidden="true"><Check size={14} strokeWidth={2.5} /></span>}
          </a>
        ))}
      </nav>
      {group && group.subcategories.length > 1 && (
        <nav className="subcategory-nav" aria-label={"Danh mục con của " + group.name}>
          <a className="category-chip" href={"#cua-hang/" + group.id}
            aria-current={subcategory ? undefined : "page"} onClick={onClearSearch}>
            <LayoutGrid aria-hidden="true" focusable="false" strokeWidth={1.75} />
            Tất cả
          </a>
          {group.subcategories.map(({ id, name }) => {
            const Icon = subcategoryIcons[id];
            return (
              <a key={id} className="category-chip" href={"#cua-hang/" + id}
                aria-current={subcategory === id ? "page" : undefined} onClick={onClearSearch}>
                <Icon aria-hidden="true" focusable="false" strokeWidth={1.75} />
                {name}
              </a>
            );
          })}
        </nav>
      )}
    </section>
  );
}

const ProductCard = memo(function ProductCard({ product, quantity, favorite, demo, onFavorite, onProduct, onAdd, onQuantity }: {
  product: Product; quantity: number; favorite: boolean | null; demo: boolean;
} & Omit<ProductActions, "cart" | "favorites">) {
  const discount = product.before ? Math.round((1 - product.price / product.before) * 100) : 0;
  const hasSharedName = hasSharedProductName(product);
  const name = product.displayName ?? product.name;
  const accessibleName = hasSharedName ? name + ", mã hàng " + product.id : name;
  const selectionName = product.size || product.packaging !== "1 đơn vị"
    ? accessibleName + ", " + formatProductSize(product) : accessibleName;
  const priceId = "product-price-" + product.id;
  return (
    <article className="product-card">
      <div className="product-stage">
        <ProductArt photo={product.photo} />
        <div className="product-tags">
          {discount > 0 ? <span className="product-sale">−{discount}%</span>
            : product.newArrival && <span className="product-new">Hàng mới</span>}
          {hasSharedName && <span className="product-sku">{product.id}</span>}
        </div>
      </div>
      <h3 className="product-info">
        <button type="button" className="product-link" onClick={() => onProduct(product)}
          aria-label={"Xem " + accessibleName} aria-haspopup="dialog" aria-describedby={priceId}>
          <span className="product-name">{name}</span>
        </button>
      </h3>
      <button type="button" className="product-favorite" aria-label={"Yêu thích " + selectionName}
        disabled={favorite === null} aria-pressed={favorite ?? false} onClick={() => onFavorite(product.id, !favorite)}>
        <Heart size={18} strokeWidth={1.7} fill={favorite ? "currentColor" : "none"} aria-hidden="true" />
      </button>
      <div className="product-bottom" id={priceId}>
        <div className="product-prices">
          <strong>{formatNumber(product.price)}<small>{"\u00a0"}Ft</small></strong>
          {product.before && <del>{formatMoney(product.before)}</del>}
        </div>
        <ProductMeasurement product={product} />
      </div>
      <span className="product-availability">{demo ? "Có thể đặt thử" : "Có thể đặt hàng"}</span>
      <Quantity name={selectionName} value={quantity}
        onFirstAdd={() => onAdd(product)} onChange={(value) => onQuantity(product.id, value)} />
    </article>
  );
});

function ProductResults({ items, cart, favorites, ...actions }: ProductActions & { items: readonly Product[]; demo: boolean }) {
  const [requestedPage, setPage] = useState(1);
  const results = useRef<HTMLDivElement>(null);
  const lastPage = Math.ceil(items.length / PAGE_SIZE);
  const page = Math.min(requestedPage, lastPage);
  const shown = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function goToPage(next: number) {
    setPage(next);
    results.current?.focus({ preventScroll: true });
    results.current?.scrollIntoView({ block: "start" });
  }

  return (
    <>
      <div className="product-grid" ref={results} tabIndex={-1} aria-label={"Sản phẩm trang " + page}>
        {shown.map((product) => <ProductCard key={product.id} product={product} quantity={cart[product.id] ?? 0}
          favorite={favorites?.has(product.id) ?? null} {...actions} />)}
      </div>
      {lastPage > 1 && (
        <nav className="product-pagination" aria-label="Trang sản phẩm">
          <button type="button" className="button button-outline" disabled={page === 1} onClick={() => goToPage(page - 1)}>Trang trước</button>
          <span role="status">{formatNumber(page)} / {formatNumber(lastPage)}</span>
          <button type="button" className="button button-outline" disabled={page === lastPage} onClick={() => goToPage(page + 1)}>Trang sau</button>
        </nav>
      )}
    </>
  );
}

export const Catalog = memo(function Catalog({ featured = false, search = "", selected = "", favorites, onClearSearch, ...actions }: ProductActions & {
  featured?: boolean; search?: string; selected?: string; demo: boolean; onClearSearch: () => void;
}) {
  const [sort, setSort] = useState("suggested");
  const [showNew, setShowNew] = useState(false);
  const group = groups.find(({ id, subcategories }) => id === selected || subcategories.some((child) => child.id === selected));
  const subcategory = group?.subcategories.find(({ id }) => id === selected);
  const sections = subcategory?.sections ?? group?.sections;
  const term = normalizeSearch(search);
  const favoritesOnly = selected === "yeu-thich";
  const savedSelection = favoritesOnly ? favorites : null;
  const showCategories = !term && !favoritesOnly;
  const showingNew = showNew && arrivals.length > 0;
  const highlights = showingNew ? arrivals : discounted;
  const items = useMemo(() => {
    if (featured) return (highlights.length ? highlights : products).slice(0, FEATURED_PRODUCT_LIMIT);
    let matches = products;
    if (term) matches = searchProducts(term);
    else if (favoritesOnly) matches = savedSelection?.size ? products.filter((product) => savedSelection.has(product.id)) : [];
    else if (sections) matches = products.filter((product) => sections.some((section) => section === product.category));
    if (sort === "suggested") return matches;
    const direction = sort === "price-up" ? 1 : -1;
    return [...matches].sort((a, b) => (a.price - b.price) * direction);
  }, [sections, featured, highlights, sort, term, favoritesOnly, savedSelection]);
  const shelfTitle = showingNew ? "Hàng mới về" : discounted.length ? "Ưu đãi tuần này" : "Sản phẩm nổi bật";
  const catalogClass = featured ? "catalog featured-catalog" : showCategories ? "catalog page-section" : "catalog catalog-search";

  return (
    <div className={catalogClass}>
      {!featured && showCategories && <div className="section-heading catalog-heading market-banner"><h1>Cửa hàng</h1></div>}
      {showCategories && <CategoryMenu group={group} subcategory={subcategory?.id} featured={featured} onClearSearch={onClearSearch} />}
      <section className="product-shelf" aria-labelledby="product-heading">
        <div className="shelf-heading products-heading">
          <div className="shelf-title">
            {featured && <span className="shelf-symbol" aria-hidden="true"><Tag size={20} /></span>}
            <div>
              {!showCategories ? <h1 id="product-heading">{term ? "Kết quả tìm kiếm" : "Sản phẩm yêu thích"}</h1>
                : <h2 id="product-heading">{featured ? shelfTitle : subcategory?.name ?? group?.name ?? "Tất cả sản phẩm"}</h2>}
              {!featured && <p className="result-count" role="status">{formatNumber(items.length)} sản phẩm{term && <> cho “{search.trim()}”</>}</p>}
            </div>
          </div>
          <div className="shelf-tools">
            {favoritesOnly ? <a className="section-link" href="#cua-hang" onClick={onClearSearch}>Tất cả sản phẩm</a>
              : <a className="section-link" href="#cua-hang/yeu-thich" onClick={onClearSearch}><Heart size={16} aria-hidden="true" /> Yêu thích</a>}
            {featured && arrivals.length > 0 && (
              <div className="shelf-switch" role="group" aria-label="Chọn nhóm sản phẩm">
                <button type="button" aria-pressed={!showingNew} onClick={() => setShowNew(false)}>Đang giảm</button>
                <button type="button" aria-pressed={showingNew} onClick={() => setShowNew(true)}>Hàng mới</button>
              </div>
            )}
            {!featured && items.length > 0 && (
              <label className="sort-picker"><SlidersHorizontal size={15} aria-hidden="true" />
                <select aria-label="Sắp xếp sản phẩm" value={sort} onChange={(event) => setSort(event.target.value)}>
                  <option value="suggested">{term ? "Liên quan nhất" : "Gợi ý"}</option><option value="price-up">Giá tăng dần</option><option value="price-down">Giá giảm dần</option>
                </select><ChevronDown size={15} aria-hidden="true" />
              </label>
            )}
          </div>
        </div>
        {items.length ? (
          <ProductResults key={JSON.stringify([featured, selected, term, sort, showingNew])} items={items} favorites={favorites} {...actions} />
        ) : favoritesOnly ? (
          <div className="empty-state"><Heart size={26} aria-hidden="true" /><p>Chạm vào trái tim trên sản phẩm để lưu vào đây.</p></div>
        ) : <EmptyState title="Chưa tìm thấy sản phẩm" detail="Thử một phần tên sản phẩm, mã hàng hoặc mã vạch." icon="search"
          action={<a className="button button-outline" href="#cua-hang" onClick={onClearSearch}>Xem tất cả sản phẩm</a>} />}
      </section>
    </div>
  );
});
