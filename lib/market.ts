import catalog from "./market-products.json";
import { readCatalogPack } from "./market-pack";

export const categoryGroups = [
  {
    id: "groceries", name: "Thực phẩm & ăn vặt", children: [
      { id: "food", name: "Thực phẩm", sections: ["produce", "bakery", "dairy", "pantry"] },
      { id: "snacks", name: "Bánh kẹo & ăn vặt", sections: ["snacks"] },
    ],
  },
  {
    id: "beverages", name: "Đồ uống", children: [
      { id: "drinks", name: "Nước giải khát", sections: ["drinks"] },
      { id: "coffee", name: "Trà & cà phê", sections: ["coffee"] },
      { id: "alcohol", name: "Bia & rượu", sections: ["alcohol"] },
    ],
  },
  {
    id: "health-and-beauty", name: "Sức khỏe & làm đẹp", children: [
      { id: "care", name: "Chăm sóc cá nhân", sections: ["care", "oral"] },
      { id: "beauty", name: "Mỹ phẩm & nước hoa", sections: ["beauty"] },
      { id: "health", name: "Chăm sóc sức khỏe", sections: ["health"] },
    ],
  },
  {
    id: "household", name: "Nhà cửa & đồ dùng", children: [
      { id: "home", name: "Gia dụng", sections: ["home", "fragrance"] },
      { id: "cleaning", name: "Giặt giũ & tẩy rửa", sections: ["cleaning"] },
      { id: "paper", name: "Giấy & khăn", sections: ["paper"] },
      { id: "electronics", name: "Đồ điện & pin", sections: ["electronics"] },
      { id: "stationery", name: "Văn phòng phẩm", sections: ["stationery"] },
    ],
  },
  {
    id: "family", name: "Mẹ, bé & đồ chơi", children: [
      { id: "baby", name: "Mẹ & bé", sections: ["baby"] },
      { id: "toys", name: "Đồ chơi", sections: ["toys"] },
    ],
  },
  {
    id: "pets", name: "Thú cưng", children: [
      { id: "pet", name: "Thú cưng", sections: ["pet"] },
    ],
  },
] as const;

type ProductCategory = typeof categoryGroups[number]["children"][number]["sections"][number];

const metricUnits = { g: "kg", ml: "l" } as const;

export type Product = {
  id: string;
  name: string;
  displayName?: string;
  category: ProductCategory;
  packaging: string;
  // Total content of one sellable pack in grams or millilitres.
  size?: { amount: number; unit: keyof typeof metricUnits; count?: number; approximate?: true };
  price: number;
  before?: number;
  photo: string;
  barcode: string;
  searchTerms?: string;
  newArrival?: true;
};

export const products: readonly Product[] = (catalog as readonly Product[]).map(readCatalogPack);
export const hasFreshProduce = products.some((product) => product.category === "produce");
const productsById = new Map(products.map((product) => [product.id, product]));

export const POINTS_SPEND = 100;
export const DELIVERY_FEE = 1290;
export const FREE_DELIVERY_MINIMUM = 12000;
export const MAX_QUANTITY = 50;
export const MEMBER_CODE_PATTERN = /^ANZ-(?:[A-F0-9]{4}-){2}[A-F0-9]{4}$/;

export const formatNumber = new Intl.NumberFormat("vi-VN").format;

export const cardPortal = "https://anzmarket.ugyfelkartya.hu";
export const REFERRAL_POINTS = 20;
export const REFERRAL_CODE_PATTERN = /^ANZ-[A-F0-9]{8}$/;

export const pointRewards = [
  { pointsCost: 500, percent: 5 },
  { pointsCost: 1500, percent: 10 },
  { pointsCost: 2500, percent: 15 },
].map(({ pointsCost, percent }) => ({
  pointsCost, percent, code: `DIEM${pointsCost}`, value: `−${percent}%`,
  title: `Đổi ${formatNumber(pointsCost)} điểm giảm ${percent}%`, label: `Đổi ${formatNumber(pointsCost)} điểm`,
  description: `Dùng ${formatNumber(pointsCost)} điểm để giảm ${percent}% tiền hàng khi đặt trên web.`,
  color: "sage", icon: "gift", image: "/market/offers/qua-thanh-vien.webp",
} as const));

export function nextPointReward(points: number) {
  return pointRewards.find(({ pointsCost }) => pointsCost > points) ?? pointRewards[pointRewards.length - 1];
}

export const produceOffer = { code: "TUOI10", title: "Giảm 10% rau củ & trái cây", label: "Rau củ & trái cây", description: "Từ 2.500 Ft rau củ và trái cây.", value: "−10%", minimum: 2500, color: "lime", icon: "leaf", image: "/market/offers/rau-cu.webp" } as const;

const configuredOffers = [
  produceOffer,
  { code: "FREESHIP", title: "Miễn phí giao hàng", label: "Phí giao tận nơi", description: "Đơn giao tận nơi từ 8.000 Ft tiền hàng.", value: "0 Ft", minimum: 8000, color: "peach", icon: "truck", image: "/market/offers/giao-hang.webp" },
  ...pointRewards,
] as const;

export type Offer = typeof configuredOffers[number];
export const offers: readonly Offer[] = configuredOffers.filter((offer) => offer.code !== produceOffer.code || hasFreshProduce);
export type Cart = Record<string, number>;
export type Delivery = "pickup" | "delivery";
export type OrderStatus = "new" | "confirmed" | "ready" | "completed" | "cancelled";
export type OrderContact = {
  name: string;
  phone: string;
  address: string;
  note: string;
  // Orders placed before the checkout form was split only have the four fields above.
  email?: string;
  postalCode?: string;
  city?: string;
};
export type Contact = Required<OrderContact>;
export type CheckoutValues = {
  delivery: Delivery;
  contact: Contact;
  code: string;
  expectedCode: string;
  expectedTotal: number;
};

type Line = { id: string; name: string; unit: string; price: number; quantity: number; photo: string | number };

export type Quote = {
  lines: Line[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  points: number;
  // Orders placed before point redemption have no debit in their saved quote.
  pointsRedeemed?: number;
  code: string;
  offerError: string;
};

export type CustomerOrder = {
  id: string;
  status: OrderStatus;
  delivery: Delivery;
  quote: Quote;
  pointsEarned: number;
  createdAt: string;
  updatedAt: string;
};

export type MarketSnapshot = {
  memberSyncAvailable?: boolean;
  demo: false;
  member: { id: string; name: string; phone?: string; email?: string; registered: boolean; referralCode: string } | null;
  canManage: boolean;
  points: number;
  referralCredits: { id: number; points: number; createdAt: string }[];
  orders: CustomerOrder[];
  savedOffers: string[];
  activatedOffers: string[];
  readOffers: string[];
};

export const statusNames: Record<OrderStatus, string> = {
  new: "Chờ xác nhận",
  confirmed: "Đang chuẩn bị",
  ready: "Sẵn sàng",
  completed: "Hoàn tất",
  cancelled: "Đã hủy",
};

export const nextStatuses: Record<OrderStatus, OrderStatus[]> = {
  new: ["confirmed", "cancelled"],
  confirmed: ["ready", "cancelled"],
  ready: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export function orderStatus(order: CustomerOrder) {
  if (order.status === "ready") return order.delivery === "delivery" ? "Đang giao" : "Sẵn sàng nhận";
  return statusNames[order.status];
}

export function formatMoney(amount: number) {
  return formatNumber(amount) + "\u00a0Ft";
}

export function formatProductSize({ packaging, size }: Product, number = formatNumber) {
  if (!size || !Number.isFinite(size.amount) || size.amount <= 0) return packaging;
  const count = size.count && Number.isSafeInteger(size.count) && size.count > 1 ? size.count : 1;
  const amountPerItem = size.amount / count;
  const scale = amountPerItem >= 1000 ? 1000 : 1;
  const unit = scale === 1000 ? metricUnits[size.unit] : size.unit;
  const amount = number(amountPerItem / scale);
  const quantity = (count > 1 ? count + " × " : "") + amount + "\u00a0" + unit;
  const pack = ["1 đơn vị", "ml", "g"].includes(packaging) ? "" : packaging + " · ";
  return pack + (size.approximate ? "≈" : "") + quantity;
}

export function formatProductUnitPrice({ price, size }: Product, money = formatMoney) {
  if (!size || !Number.isFinite(size.amount) || size.amount <= 0) return null;
  const amount = Math.round(price * 1000 / size.amount);
  return `${size.approximate ? "≈" : ""}${money(amount)}/${metricUnits[size.unit]}`;
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: "Europe/Budapest" }).format(new Date(value));
}

export function normalizeSearch(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function cleanCart(value: unknown): Cart {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const entries = value as Record<string, unknown>;
  return Object.fromEntries(Object.entries(entries).flatMap(([id, quantity]) => {
    return productsById.has(id) && typeof quantity === "number" && Number.isInteger(quantity) && quantity > 0
      ? [[id, Math.min(MAX_QUANTITY, quantity)]] : [];
  }));
}

export function getQuote(cart: Cart, delivery: Delivery, rawCode: string, balance?: number): Quote {
  let produceSubtotal = 0;
  const lines = Object.entries(cart).flatMap(([id, quantity]) => {
    const product = productsById.get(id);
    if (!product || !quantity) return [];
    const { name, price, photo, category } = product;
    if (category === "produce") produceSubtotal += price * quantity;
    return [{ id, name, unit: formatProductSize(product), price, photo, quantity }];
  });
  const subtotal = lines.reduce((total, line) => total + line.price * line.quantity, 0);
  let deliveryFee = delivery === "delivery" && subtotal < FREE_DELIVERY_MINIMUM ? DELIVERY_FEE : 0;
  let discount = 0;
  let pointsRedeemed = 0;
  let offerError = "";
  const code = rawCode.trim().toUpperCase();
  const offer = offers.find((item) => item.code === code);

  if (offer?.code === "TUOI10") {
    if (produceSubtotal < offer.minimum) offerError = "Cần từ 2.500 Ft rau củ và trái cây để dùng mã này.";
    else discount = Math.floor(produceSubtotal * 0.1);
  } else if (offer?.code === "FREESHIP") {
    if (delivery !== "delivery") offerError = "Mã này áp dụng khi giao tận nơi.";
    else if (subtotal < offer.minimum) offerError = "Cần từ 8.000 Ft tiền hàng để dùng mã này.";
    else deliveryFee = 0;
  } else if (offer && "pointsCost" in offer) {
    if (balance !== undefined && balance < offer.pointsCost) {
      offerError = `Cần ${formatNumber(offer.pointsCost)} điểm để giảm ${offer.percent}% tiền hàng.`;
    } else {
      discount = Math.floor(subtotal * offer.percent / 100);
      if (discount > 0) pointsRedeemed = offer.pointsCost;
      else offerError = "Tiền hàng chưa đủ để làm tròn mức giảm thành 1 Ft.";
    }
  } else if (code) {
    offerError = "Mã ưu đãi không hợp lệ.";
  }

  return {
    lines, subtotal, discount, deliveryFee, total: subtotal - discount + deliveryFee,
    points: Math.floor((subtotal - discount) / POINTS_SPEND), pointsRedeemed, code: offerError ? "" : code, offerError,
  };
}
