"use client";

import { Check, ChevronDown, SlidersHorizontal, Tag } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import {
  categories, formatMoney, formatNumber, normalizeSearch, products,
  type Cart, type Category, type Product,
} from "../lib/market";
import { EmptyState, ProductArt, ProductMeasurement, Quantity } from "./market-ui";

export type ProductActions = {
  cart: Cart;
  onProduct: (product: Product) => void;
  onAdd: (product: Product) => void;
  onQuantity: (id: string, quantity: number) => void;
};

const coverTiles: Record<Category, number> = {
  food: 0, snacks: 1, drinks: 2, coffee: 3,
  care: 4, cleaning: 5, beauty: 6, paper: 7,
  home: 8, alcohol: 9, baby: 10, health: 11,
  pet: 12, electronics: 13, stationery: 14, toys: 15,
};

const aisles = categories.flatMap((category) => {
  const count = products.filter((product) => category.sections.some((section) => section === product.category)).length;
  return count ? [{ ...category, count }] : [];
});
const discounted = products.filter((product) => product.before);
const arrivals = products.filter((product) => product.newArrival);
const nameCounts = new Map<string, number>();
for (const { name } of products) {
  const key = normalizeSearch(name);
  nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
}
const PAGE_SIZE = 24;

function CategoryMenu({ selected, onClearSearch, featured }: {
  selected: string; onClearSearch?: () => void; featured: boolean;
}) {
  return (
    <section className="aisles" aria-labelledby="aisle-heading">
      <div className="shelf-heading">
        <h2 id="aisle-heading">Danh mục</h2>
        <a className="section-link" href="#cua-hang" onClick={onClearSearch}>{featured ? "Xem cửa hàng" : "Tất cả danh mục"}</a>
      </div>
      <div className="aisle-grid">
        {aisles.map(({ id, name, count }) => {
          const tile = coverTiles[id];
          const backgroundPosition = (tile % 4) * 100 / 3 + "% " + Math.floor(tile / 4) * 100 / 3 + "%";
          return (
            <a key={id} className="aisle" data-category={id} href={"#cua-hang/" + id}
              aria-current={selected === id ? "true" : undefined} onClick={onClearSearch}>
              <span className="aisle-image" style={{ backgroundPosition }} aria-hidden="true" />
              <span className="aisle-label"><strong>{name}</strong><small>{formatNumber(count)} sản phẩm</small></span>
              {selected === id && <span className="aisle-check" aria-hidden="true"><Check size={14} strokeWidth={2.5} /></span>}
            </a>
          );
        })}
      </div>
    </section>
  );
}

function ProductCard({ product, quantity, onProduct, onAdd, onQuantity }: {
  product: Product; quantity: number;
} & Omit<ProductActions, "cart">) {
  const discount = product.before ? Math.round((1 - product.price / product.before) * 100) : 0;
  const hasSharedName = (nameCounts.get(normalizeSearch(product.name)) ?? 0) > 1;
  return (
    <article className="product-card">
      <button type="button" className="product-link" onClick={() => onProduct(product)}
        aria-label={"Xem " + product.name + (hasSharedName ? ", mã hàng " + product.id : "")} aria-describedby={"product-measurement-" + product.id}>
        <ProductArt photo={product.photo} />
        {discount > 0 ? <span className="product-sale">−{discount}%</span>
          : product.newArrival && <span className="product-new">Hàng mới</span>}
        <span className="product-info">
          <strong>{product.name}</strong>
          {hasSharedName && <small className="muted">{product.id}</small>}
          <ProductMeasurement product={product} id={"product-measurement-" + product.id} />
        </span>
      </button>
      <div className="product-bottom">
        <div className="product-prices"><strong>{formatMoney(product.price)}</strong>{product.before && <del>{formatMoney(product.before)}</del>}</div>
        <Quantity name={product.name} value={quantity} onFirstAdd={() => onAdd(product)} onChange={(value) => onQuantity(product.id, value)} />
      </div>
    </article>
  );
}

function ProductResults({ items, cart, ...actions }: ProductActions & { items: readonly Product[] }) {
  const [page, setPage] = useState(1);
  const results = useRef<HTMLDivElement>(null);
  const lastPage = Math.ceil(items.length / PAGE_SIZE);
  const shown = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function goToPage(next: number) {
    setPage(next);
    results.current?.focus({ preventScroll: true });
    results.current?.scrollIntoView({ block: "start" });
  }

  return (
    <>
      <div className="product-grid" ref={results} tabIndex={-1} aria-label={"Sản phẩm trang " + page}>
        {shown.map((product) => <ProductCard key={product.id} product={product} quantity={cart[product.id] ?? 0} {...actions} />)}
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

export function Catalog({ featured = false, search = "", selected = "", onClearSearch, ...actions }: ProductActions & {
  featured?: boolean; search?: string; selected?: string; onClearSearch: () => void;
}) {
  const [sort, setSort] = useState("suggested");
  const [showNew, setShowNew] = useState(false);
  const aisle = aisles.find(({ id }) => id === selected);
  const term = normalizeSearch(search);
  const showingNew = showNew && arrivals.length > 0;
  const highlights = showingNew ? arrivals : discounted;
  const items = useMemo(() => {
    if (featured) return (highlights.length ? highlights : products).slice(0, 4);
    const matches = products.filter((product) =>
      (!aisle || aisle.sections.some((section) => section === product.category)) &&
      (!term || normalizeSearch([product.name, product.id, product.barcode, product.searchTerms].join(" ")).includes(term)));
    if (sort === "price-up") matches.sort((a, b) => a.price - b.price);
    if (sort === "price-down") matches.sort((a, b) => b.price - a.price);
    return matches;
  }, [aisle, featured, highlights, sort, term]);
  const shelfTitle = showingNew ? "Hàng mới về" : discounted.length ? "Ưu đãi tuần này" : "Sản phẩm nổi bật";
  const resultsTitle = term ? "Kết quả tìm kiếm" : aisle?.name ?? "Tất cả sản phẩm";

  return (
    <div className={featured ? "catalog featured-catalog" : "catalog page-section"}>
      {!featured && <div className="section-heading catalog-heading"><h1>Cửa hàng</h1></div>}
      <CategoryMenu selected={selected} featured={featured} onClearSearch={onClearSearch} />
      <section className="product-shelf" aria-labelledby="product-heading">
        <div className="shelf-heading products-heading">
          <div className="shelf-title">
            {featured && <span className="shelf-symbol" aria-hidden="true"><Tag size={20} /></span>}
            <div>
              <h2 id="product-heading">{featured ? shelfTitle : resultsTitle}</h2>
              {!featured && <p className="result-count" role="status">{formatNumber(items.length)} sản phẩm{term && <> cho “{search.trim()}”</>}</p>}
            </div>
          </div>
          {featured && arrivals.length > 0 && (
            <div className="shelf-switch" role="group" aria-label="Chọn nhóm sản phẩm">
              <button type="button" aria-pressed={!showingNew} onClick={() => setShowNew(false)}>Đang giảm</button>
              <button type="button" aria-pressed={showingNew} onClick={() => setShowNew(true)}>Hàng mới</button>
            </div>
          )}
          {!featured && items.length > 0 && (
            <label className="sort-picker"><SlidersHorizontal size={15} aria-hidden="true" />
              <select aria-label="Sắp xếp sản phẩm" value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="suggested">Gợi ý</option><option value="price-up">Giá tăng dần</option><option value="price-down">Giá giảm dần</option>
              </select><ChevronDown size={15} aria-hidden="true" />
            </label>
          )}
        </div>
        {items.length ? (
          <ProductResults key={JSON.stringify([selected, term, sort])} items={items} {...actions} />
        ) : <EmptyState title="Chưa tìm thấy sản phẩm" detail="Thử tên khác hoặc xem lại tất cả sản phẩm trong cửa hàng." icon="search"
          action={<a className="button button-outline" href="#cua-hang" onClick={onClearSearch}>Xem tất cả sản phẩm</a>} />}
      </section>
    </div>
  );
}
