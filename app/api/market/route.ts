import { waitUntil } from "cloudflare:workers";
import { and, desc, eq, sum } from "drizzle-orm";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { offerActivity, orders } from "../../../db/schema";
import { notifyOrderStatus } from "../../../lib/market-push";
import { storeSettings } from "../../../lib/store-settings";
import {
  cleanCart, DEMO_POINTS, demoContact, getQuote, nextStatuses, offers,
  type Contact, type CustomerOrder, type Delivery, type MarketSnapshot, type OrderStatus,
} from "../../../lib/market";

export const dynamic = "force-dynamic";

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

function problem(message: string, status = 400) {
  return reply({ message }, status);
}

function customerOrders(customerId: string, demo: boolean) {
  return and(eq(orders.customerId, customerId), eq(orders.demo, demo));
}

function visibleOrder(order: typeof orders.$inferSelect): CustomerOrder {
  const { id, status, delivery, quote, pointsEarned, createdAt, updatedAt } = order;
  return { id, status, delivery, quote, pointsEarned, createdAt, updatedAt };
}

async function pointsBalance(customerId: string, demo: boolean) {
  const [total] = await getDb().select({ points: sum(orders.pointsEarned) }).from(orders).where(customerOrders(customerId, demo));
  return Number(total?.points ?? 0) + (demo ? DEMO_POINTS : 0);
}

export async function GET(request: Request) {
  const user = await getChatGPTUser();
  const { demo, canManage } = storeSettings(user?.email);

  if (new URL(request.url).searchParams.has("staff")) {
    if (!canManage) return problem("Bạn không có quyền quản lý đơn hàng.", 403);
    const rows = await getDb().select().from(orders).where(eq(orders.demo, false)).orderBy(desc(orders.createdAt)).limit(100);
    return reply({ orders: rows.map((row) => ({ ...visibleOrder(row), contact: row.contact })) });
  }

  const snapshot: MarketSnapshot = {
    demo, member: user ? { name: user.fullName ?? "Thành viên ANZ" } : null,
    canManage, points: demo ? DEMO_POINTS : 0, orders: [], savedOffers: [], readOffers: [],
  };
  if (!user) return reply(snapshot);

  const [recent, activity, points] = await Promise.all([
    getDb().select().from(orders).where(customerOrders(user.userId, demo)).orderBy(desc(orders.createdAt)).limit(100),
    getDb().select({ code: offerActivity.code, kind: offerActivity.kind }).from(offerActivity)
      .where(and(eq(offerActivity.customerId, user.userId), eq(offerActivity.demo, demo))),
    pointsBalance(user.userId, demo),
  ]);
  return reply({
    ...snapshot, points, orders: recent.map(visibleOrder),
    savedOffers: activity.filter((row) => row.kind === "saved").map((row) => row.code),
    readOffers: activity.filter((row) => row.kind === "read").map((row) => row.code),
  } satisfies MarketSnapshot);
}

function getText(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function contactFor(rawContact: unknown, delivery: Delivery, demo: boolean): Contact | null {
  if (demo) return { ...demoContact, address: delivery === "delivery" ? demoContact.address : "" };
  if (!rawContact || typeof rawContact !== "object") return null;
  const raw = rawContact as Record<string, unknown>;
  const name = getText(raw.name, 100);
  const phone = getText(raw.phone, 32);
  const address = delivery === "delivery" ? getText(raw.address, 250) : "";
  const note = getText(raw.note, 400);
  const digits = phone.replace(/\D/g, "").length;
  if (!name || !/^[+0-9(). -]+$/.test(phone) || digits < 7 || digits > 15 || (delivery === "delivery" && !address)) return null;
  return { name, phone, address, note };
}

async function createOrder(raw: Record<string, unknown>, customerId: string, demo: boolean) {
  const requestId = getText(raw.requestId, 50);
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(requestId)) return problem("Mã yêu cầu đặt hàng không hợp lệ.");
  const db = getDb();
  const requestOrder = and(customerOrders(customerId, demo), eq(orders.requestId, requestId));
  const [existing] = await db.select().from(orders).where(requestOrder).limit(1);
  if (existing) return reply({ order: visibleOrder(existing) });

  if (raw.delivery !== "pickup" && raw.delivery !== "delivery") return problem("Hãy chọn cách nhận hàng.");
  const contact = contactFor(raw.contact, raw.delivery, demo);
  if (!contact) return problem("Hãy kiểm tra tên, số điện thoại và địa chỉ nhận hàng.");
  const quote = getQuote(cleanCart(raw.cart), raw.delivery, getText(raw.code, 30), await pointsBalance(customerId, demo));
  if (!quote.lines.length) return problem("Giỏ hàng đang trống.");
  if (quote.offerError) return problem(quote.offerError);

  const now = new Date().toISOString();
  const [created] = await db.insert(orders).values({
    id: "ANZ-" + crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase(),
    customerId, requestId, demo, status: "new", delivery: raw.delivery, contact, quote,
    pointsEarned: 0, createdAt: now, updatedAt: now,
  }).onConflictDoNothing({
    target: [orders.customerId, orders.demo, orders.requestId],
  }).returning();
  const order = created ?? (await db.select().from(orders).where(requestOrder).limit(1))[0];
  return reply({ order: visibleOrder(order) }, created ? 201 : 200);
}

async function changeOrderStatus(raw: Record<string, unknown>, scope: { customerId: string; demo: boolean; canManage: boolean; origin: string }) {
  const simulate = raw.action === "complete-demo";
  if ((simulate && !scope.demo) || (!simulate && !scope.canManage)) return problem("Bạn không có quyền cập nhật đơn này.", 403);
  const db = getDb();
  const id = getText(raw.id, 30);
  const condition = and(eq(orders.id, id), simulate ? customerOrders(scope.customerId, true) : eq(orders.demo, false));
  const [order] = await db.select().from(orders).where(condition).limit(1);
  if (!order) return problem("Không tìm thấy đơn hàng.", 404);

  const status = (simulate ? "completed" : raw.status) as OrderStatus;
  if (order.status === status) return reply({ order: visibleOrder(order) });
  const allowed = simulate ? order.status === "new" : nextStatuses[order.status].includes(status);
  if (!allowed) return problem("Trạng thái đơn hàng đã thay đổi. Hãy tải lại và thử lại.", 409);

  const [updated] = await db.update(orders).set({
    status, pointsEarned: status === "completed" ? order.quote.points : 0, updatedAt: new Date().toISOString(),
  }).where(and(condition, eq(orders.status, order.status))).returning();
  if (!updated) return problem("Trạng thái đơn hàng đã thay đổi. Hãy tải lại và thử lại.", 409);
  waitUntil(notifyOrderStatus(updated, updated.customerId, updated.demo, scope.origin).catch(() => {
    console.warn("Order notification delivery incomplete.");
  }));
  return reply({ order: visibleOrder(updated) });
}

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return problem("Yêu cầu không hợp lệ.", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return problem("Yêu cầu không hợp lệ.", 415);
  if (Number(request.headers.get("content-length")) > 16_384) return problem("Yêu cầu quá dài.", 413);

  const user = await getChatGPTUser();
  if (!user) return problem("Vui lòng đăng nhập để tiếp tục.", 401);
  const { demo, canManage } = storeSettings(user.email);
  let input: Record<string, unknown>;
  try {
    const body = await request.text();
    if (body.length > 16_384) return problem("Yêu cầu quá dài.", 413);
    input = JSON.parse(body);
    if (!input || typeof input !== "object" || Array.isArray(input)) return problem("Yêu cầu không hợp lệ.");
  } catch {
    return problem("Yêu cầu không hợp lệ.");
  }

  if (input.action === "order") return createOrder(input, user.userId, demo);
  if (input.action === "complete-demo" || input.action === "update-order") {
    return changeOrderStatus(input, { customerId: user.userId, demo, canManage, origin: new URL(request.url).origin });
  }

  const db = getDb();
  if (input.action === "read-offers") {
    await db.insert(offerActivity).values(offers.map(({ code }) => ({
      customerId: user.userId, demo, code, kind: "read" as const,
    }))).onConflictDoNothing();
    return reply({ ok: true });
  }
  if (input.action === "save-offer") {
    const offer = offers.find(({ code }) => code === input.code);
    if (!offer || typeof input.saved !== "boolean") return problem("Không tìm thấy ưu đãi.", 404);
    if (input.saved) {
      await db.insert(offerActivity).values({ customerId: user.userId, demo, code: offer.code, kind: "saved" }).onConflictDoNothing();
    } else {
      await db.delete(offerActivity).where(and(
        eq(offerActivity.customerId, user.userId), eq(offerActivity.demo, demo), eq(offerActivity.code, offer.code),
        eq(offerActivity.kind, "saved"),
      ));
    }
    return reply({ ok: true });
  }

  return problem("Yêu cầu không hợp lệ.");
}
