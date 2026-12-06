export const categories = [
  { id: "food", name: "Thực phẩm", sections: ["produce", "bakery", "pantry"] },
  { id: "snacks", name: "Bánh kẹo", sections: ["snacks"] },
  { id: "drinks", name: "Đồ uống", sections: ["drinks"] },
  { id: "cleaning", name: "Vệ sinh & tẩy rửa", sections: ["cleaning"] },
  { id: "home", name: "Gia dụng", sections: ["home"] },
  { id: "stationery", name: "Văn phòng phẩm", sections: ["stationery"] },
] as const;

export type Category = typeof categories[number]["id"];
type ProductCategory = typeof categories[number]["sections"][number];

const metricUnits = { g: "kg", ml: "L" } as const;

export type Product = {
  id: string;
  name: string;
  category: ProductCategory;
  packaging: string;
  size?: { amount: number; unit: keyof typeof metricUnits; approximate?: true };
  price: number;
  before?: number;
  photo: number;
  description: string;
  searchTerms?: string;
  newArrival?: true;
};

const products: readonly Product[] = [
  { id: "bo-hass", name: "Bơ Hass", category: "produce", packaging: "1 quả", size: { amount: 200, unit: "g", approximate: true }, price: 690, before: 790, photo: 0, description: "Bơ Hass có phần thịt vàng béo mịn, hợp với bánh mì nướng, salad và sinh tố." },
  { id: "dau-tay", name: "Dâu tây", category: "produce", packaging: "Hộp", size: { amount: 250, unit: "g" }, price: 1590, photo: 1, description: "Dâu tây mọng nước, vị ngọt nhẹ. Dùng ngay hoặc ăn kèm sữa chua và ngũ cốc." },
  { id: "sua-yen-mach", name: "Sữa yến mạch", category: "drinks", packaging: "Hộp", size: { amount: 1000, unit: "ml" }, price: 1190, photo: 2, description: "Sữa yến mạch dịu nhẹ, thích hợp pha cà phê hoặc dùng cùng ngũ cốc buổi sáng." },
  { id: "banh-mi-sourdough", name: "Bánh mì sourdough", category: "bakery", packaging: "Ổ", size: { amount: 400, unit: "g" }, price: 1490, photo: 3, description: "Bánh mì lên men tự nhiên, vỏ giòn và ruột mềm. Có thể nướng lát trước khi dùng." },
  { id: "ca-chua-bi", name: "Cà chua bi", category: "produce", packaging: "Hộp", size: { amount: 250, unit: "g" }, price: 890, photo: 4, description: "Cà chua bi có vị chua ngọt, dùng với salad, mì Ý hoặc nướng cùng dầu ô liu." },
  { id: "hat-dieu", name: "Hạt điều rang", category: "snacks", packaging: "Hũ", size: { amount: 180, unit: "g" }, price: 1890, before: 2190, photo: 5, description: "Hạt điều rang giòn và bùi. Có thể dùng như món ăn nhẹ hoặc rắc vào salad." },
  { id: "tra-dao", name: "Trà đào", category: "drinks", packaging: "Chai", size: { amount: 330, unit: "ml" }, price: 690, photo: 6, description: "Trà đào thơm nhẹ, ngon hơn khi uống lạnh.", searchTerms: "barackos jegestea" },
  { id: "mi-ramen", name: "Mì ramen cay", category: "pantry", packaging: "Gói", size: { amount: 120, unit: "g" }, price: 590, photo: 7, description: "Mì ramen với nước dùng vị cay. Thêm rau hoặc trứng tùy khẩu vị.", searchTerms: "instant tészta" },
];

const demoProducts: readonly Product[] = [
  { id: "banh-quy-bo", name: "Bánh quy bơ", category: "snacks", packaging: "Hộp", size: { amount: 150, unit: "g" }, price: 699, before: 849, photo: 8, description: "Bánh quy bơ giòn, đóng hộp 150 g.", searchTerms: "vajas keksz" },
  { id: "nuoc-rua-chen-chanh", name: "Nước rửa chén chanh", category: "cleaning", packaging: "Chai", size: { amount: 500, unit: "ml" }, price: 649, before: 790, photo: 9, description: "Nước rửa chén hương chanh, chai 500 ml.", searchTerms: "citromos mosogatószer nước rửa bát" },
  { id: "khan-giay-bep", name: "Khăn giấy bếp", category: "home", packaging: "Gói 2 cuộn", price: 790, photo: 10, description: "Khăn giấy dùng trong bếp, đóng gói hai cuộn.", searchTerms: "konyhai papírtörlő", newArrival: true },
  { id: "so-tay-a5", name: "Sổ tay A5", category: "stationery", packaging: "1 quyển", price: 590, photo: 11, description: "Sổ tay gáy lò xo khổ A5.", searchTerms: "spirálfüzet", newArrival: true },
  ...products,
];

export function marketProducts(demo: boolean) {
  return demo ? demoProducts : products;
}

export const POINTS_SPEND = 100;
export const POINTS_GOAL = 300;
export const DEMO_POINTS = 240;
export const DELIVERY_FEE = 1290;
export const FREE_DELIVERY_MINIMUM = 12000;
export const MAX_QUANTITY = 50;
export const MEMBER_CODE_PATTERN = /^ANZ-(?:[A-F0-9]{4}-){2}[A-F0-9]{4}$/;

export const memberOffer = {
  code: "ANZ500", title: "Tặng 500 Ft cho thành viên", label: "Ưu đãi thành viên", description: "Từ 3.500 Ft tiền hàng khi đạt 300 điểm.", value: "−500 Ft", minimum: 3500, discount: 500, color: "sage", icon: "gift", image: "/market/offers/qua-thanh-vien.webp",
} as const;

export const produceOffer = { code: "TUOI10", title: "Giảm 10% rau củ & trái cây", label: "Rau củ & trái cây", description: "Từ 2.500 Ft rau củ và trái cây.", value: "−10%", minimum: 2500, color: "lime", icon: "leaf", image: "/market/offers/rau-cu.webp" } as const;

export const offers = [
  produceOffer,
  { code: "FREESHIP", title: "Miễn phí giao hàng", label: "Phí giao tận nơi", description: "Đơn giao tận nơi từ 8.000 Ft tiền hàng.", value: "0 Ft", minimum: 8000, color: "peach", icon: "truck", image: "/market/offers/giao-hang.webp" },
  memberOffer,
] as const;

export type Offer = typeof offers[number];
export type Cart = Record<string, number>;
export type Delivery = "pickup" | "delivery";
export type OrderStatus = "new" | "confirmed" | "ready" | "completed" | "cancelled";
export type Contact = { name: string; phone: string; address: string; note: string };
export type CheckoutValues = {
  delivery: Delivery;
  contact: Contact;
  code: string;
  autoApply: boolean;
  expectedCode: string;
  expectedTotal: number;
};

type Line = { id: string; name: string; unit: string; price: number; quantity: number; photo: number };

export type Quote = {
  lines: Line[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  points: number;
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
  demo: boolean;
  member: { id: string; name: string; registered: boolean } | null;
  canManage: boolean;
  points: number;
  orders: CustomerOrder[];
  savedOffers: string[];
  activatedOffers: string[];
  readOffers: string[];
};

export const demoContact: Contact = {
  name: "Khách hàng mẫu",
  phone: "+36 20 000 0000",
  address: "Địa chỉ mẫu, Hungary",
  note: "",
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

export const formatNumber = new Intl.NumberFormat("vi-VN").format;

export function formatMoney(amount: number) {
  return formatNumber(amount) + "\u00a0Ft";
}

export function formatProductSize({ packaging, size }: Product) {
  if (!size) return packaging;
  const scale = size.amount >= 1000 ? 1000 : 1;
  const unit = scale === 1000 ? metricUnits[size.unit] : size.unit;
  const amount = formatNumber(size.amount / scale);
  return `${packaging}${size.approximate ? " · ≈" : " "}${amount}\u00a0${unit}`;
}

export function formatProductUnitPrice({ price, size }: Product) {
  if (!size) return null;
  const amount = Math.round(price * 1000 / size.amount);
  return `${size.approximate ? "≈" : ""}${formatMoney(amount)}/${metricUnits[size.unit]}`;
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: "Europe/Budapest" }).format(new Date(value));
}

export function normalizeSearch(value: string) {
  return value.toLocaleLowerCase("vi").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replaceAll("đ", "d").trim();
}

export function cleanCart(value: unknown, demo = true): Cart {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const entries = value as Record<string, unknown>;
  return Object.fromEntries(marketProducts(demo).flatMap(({ id }) => {
    const quantity = entries[id];
    return typeof quantity === "number" && Number.isInteger(quantity) && quantity > 0
      ? [[id, Math.min(MAX_QUANTITY, quantity)]] : [];
  }));
}

export function getQuote(cart: Cart, delivery: Delivery, rawCode: string, balance: number): Quote {
  const lines = demoProducts.flatMap((product) => {
    const { id, name, price, photo } = product;
    return cart[id] ? [{ id, name, unit: formatProductSize(product), price, photo, quantity: cart[id] }] : [];
  });
  const subtotal = lines.reduce((total, line) => total + line.price * line.quantity, 0);
  const produceSubtotal = products.reduce((total, product) => product.category === "produce"
    ? total + product.price * (cart[product.id] ?? 0) : total, 0);
  let deliveryFee = delivery === "delivery" && subtotal < FREE_DELIVERY_MINIMUM ? DELIVERY_FEE : 0;
  let discount = 0;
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
  } else if (offer?.code === "ANZ500") {
    if (balance < POINTS_GOAL) offerError = "Cần đạt 300 điểm để dùng mã thành viên.";
    else if (subtotal < offer.minimum) offerError = "Cần từ 3.500 Ft tiền hàng để dùng mã này.";
    else discount = offer.discount;
  } else if (code) {
    offerError = "Mã ưu đãi không hợp lệ.";
  }

  return {
    lines, subtotal, discount, deliveryFee, total: subtotal - discount + deliveryFee,
    points: Math.floor((subtotal - discount) / POINTS_SPEND), code: offerError ? "" : code, offerError,
  };
}

export function getCheckoutQuote(cart: Cart, delivery: Delivery, code: string, balance: number, activated: readonly string[]): Quote {
  const base = getQuote(cart, delivery, code, balance);
  if (code.trim() || !base.lines.length) return base;

  let best = base;
  for (const offer of offers) {
    if (!activated.includes(offer.code)) continue;
    const candidate = getQuote(cart, delivery, offer.code, balance);
    if (!candidate.offerError && candidate.total < best.total) best = candidate;
  }
  return best;
}
