"use client";

import { Check, ChevronDown, SlidersHorizontal, Tag } from "lucide-react";
import { useState } from "react";
import {
  categories, formatMoney, marketProducts, normalizeSearch,
  type Cart, type Category, type Product,
} from "../lib/market";
import { EmptyState, ProductArt, ProductMeasurement, Quantity } from "./market-ui";

export type ProductActions = {
  cart: Cart;
  onProduct: (product: Product) => void;
  onAdd: (product: Product) => void;
  onQuantity: (id: string, quantity: number) => void;
};

const categoryPhotos: Record<Category, number> = {
  food: 4, snacks: 5, drinks: 6, cleaning: 9, home: 10, stationery: 11,
};

function CategoryMenu({ inventory, selected, onClearSearch, featured }: {
  inventory: readonly Product[]; selected: string; onClearSearch: () => void; featured: boolean;
}) {
  return (
    <section className="aisles" aria-labelledby="aisle-heading">
      <div className="shelf-heading">
        <h2 id="aisle-heading">Danh mục</h2>
        <a className="section-link" href="#cua-hang" onClick={onClearSearch}>{featured ? "Xem cửa hàng" : "Tất cả danh mục"}</a>
      </div>
      <div className="aisle-grid">
        {categories.map(({ id, name, sections }) => {
          const count = inventory.filter(product => sections.some(section => section === product.category)).length;
          if (!count) return null;
          return (
            <a key={id} className="aisle" data-category={id} href={"#cua-hang/" + id}
              aria-current={selected === id ? "true" : undefined} onClick={onClearSearch}>
              <span className="aisle-image"><ProductArt photo={categoryPhotos[id]} /></span>
              <span className="aisle-label"><strong>{name}</strong><small>{count} sản phẩm</small></span>
              {selected === id && <Check className="aisle-check" size={14} aria-hidden="true" />}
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
  return (
    <article className="product-card">
      <button type="button" className="product-link" onClick={() => onProduct(product)}
        aria-label={"Xem " + product.name} aria-describedby={"product-measurement-" + product.id}>
        <ProductArt photo={product.photo} />
        {discount > 0 ? <span className="product-sale">−{discount}%</span>
          : product.newArrival && <span className="product-new">Hàng mới</span>}
        <span className="product-info">
          <strong>{product.name}</strong>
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

export function Catalog({ demo, featured = false, search = "", selected = "", onClearSearch, cart, ...actions }: ProductActions & {
  demo: boolean; featured?: boolean; search?: string; selected?: string; onClearSearch: () => void;
}) {
  const [sort, setSort] = useState("suggested");
  const [showNew, setShowNew] = useState(false);
  const inventory = marketProducts(demo);
  const aisle = categories.find(({ id }) => id === selected);
  const term = normalizeSearch(search);
  const matches = inventory.filter(product =>
    (!aisle || aisle.sections.some(section => section === product.category))
    && normalizeSearch(product.name + " " + (product.searchTerms ?? "")).includes(term));
  const discounted = inventory.filter(product => product.before);
  const arrivals = inventory.filter(product => product.newArrival);
  const showingNew = showNew && arrivals.length > 0;
  const highlights = showingNew ? arrivals : discounted;
  const shown = featured ? (highlights.length ? highlights : inventory).slice(0, 4) : matches;
  if (!featured && sort !== "suggested") {
    shown.sort((a, b) => sort === "price-up" ? a.price - b.price : b.price - a.price);
  }
  const shelfTitle = showingNew ? "Hàng mới về" : discounted.length ? "Ưu đãi tuần này" : "Sản phẩm nổi bật";
  const resultsTitle = term ? "Kết quả tìm kiếm" : aisle?.name ?? "Tất cả sản phẩm";

  return (
    <div className={featured ? "catalog featured-catalog" : "catalog page-section"}>
      {!featured && <div className="section-heading catalog-heading"><h1>Cửa hàng</h1></div>}
      <CategoryMenu inventory={inventory} selected={selected} featured={featured} onClearSearch={onClearSearch} />
      <section className="product-shelf" aria-labelledby="product-heading">
        <div className="shelf-heading products-heading">
          <div className="shelf-title">
            {featured && <span className="shelf-symbol" aria-hidden="true"><Tag size={20} /></span>}
            <div>
              <h2 id="product-heading">{featured ? shelfTitle : resultsTitle}</h2>
              {!featured && <p className="result-count" role="status">{shown.length} sản phẩm{term && <> cho “{search.trim()}”</>}</p>}
            </div>
          </div>
          {featured && arrivals.length > 0 && (
            <div className="shelf-switch" role="group" aria-label="Chọn nhóm sản phẩm">
              <button type="button" aria-pressed={!showingNew} onClick={() => setShowNew(false)}>Đang giảm</button>
              <button type="button" aria-pressed={showingNew} onClick={() => setShowNew(true)}>Hàng mới</button>
            </div>
          )}
          {!featured && shown.length > 0 && (
            <label className="sort-picker"><SlidersHorizontal size={15} aria-hidden="true" />
              <select aria-label="Sắp xếp sản phẩm" value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="suggested">Gợi ý</option><option value="price-up">Giá tăng dần</option><option value="price-down">Giá giảm dần</option>
              </select><ChevronDown size={15} aria-hidden="true" />
            </label>
          )}
        </div>
        {shown.length ? (
          <div className="product-grid">
            {shown.map(product => <ProductCard key={product.id} product={product} quantity={cart[product.id] ?? 0} {...actions} />)}
          </div>
        ) : <EmptyState title="Chưa tìm thấy sản phẩm" detail="Thử tên khác hoặc xem lại tất cả sản phẩm trong cửa hàng." icon="search"
          action={<a className="button button-outline" href="#cua-hang" onClick={onClearSearch}>Xem tất cả sản phẩm</a>} />}
      </section>
    </div>
  );
}
