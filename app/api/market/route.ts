import { waitUntil } from "cloudflare:workers";
import { and, desc, eq, sum } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { memberCards, memberProfiles, offerActivity, orders } from "../../../db/schema";
import { notifyOrderStatus } from "../../../lib/market-push";
import { storeSettings } from "../../../lib/store-settings";
import {
  cleanCart, DEMO_POINTS, demoContact, getCheckoutQuote, MEMBER_CODE_PATTERN, nextStatuses, offers, POINTS_GOAL,
  type Contact, type CustomerOrder, type Delivery, type MarketSnapshot, type OrderStatus,
} from "../../../lib/market";
import { BIRTHDAY_MONTH_LENGTHS, type MemberProfileResponse } from "../../../lib/member-profile";
import { changeBuckMe, readBuckMe } from "./buckme";
import { problem, reply } from "./response";

export const dynamic = "force-dynamic";

function customerOrders(customerId: string, demo: boolean) {
  return and(eq(orders.customerId, customerId), eq(orders.demo, demo));
}

function customerOffers(customerId: string, demo: boolean) {
  return and(eq(offerActivity.customerId, customerId), eq(offerActivity.demo, demo));
}

function customerProfile(customerId: string, demo: boolean) {
  return and(eq(memberProfiles.customerId, customerId), eq(memberProfiles.demo, demo));
}

const profileFields = {
  name: memberProfiles.name, phone: memberProfiles.phone, email: memberProfiles.email,
  birthdayDay: memberProfiles.birthdayDay, birthdayMonth: memberProfiles.birthdayMonth,
};

async function activatedOffers(customerId: string, demo: boolean) {
  const rows = await getDb().select({ code: offerActivity.code }).from(offerActivity)
    .where(and(customerOffers(customerId, demo), eq(offerActivity.kind, "activated")));
  return rows.map(({ code }) => code);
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
  const query = new URL(request.url).searchParams;

  if (query.has("buckme")) {
    if (!user) return problem("Đăng nhập để mở BuckMe.", 401);
    return readBuckMe(query, user.userId, demo);
  }

  if (query.has("profile")) {
    if (!user) return problem("Đăng nhập để xem thông tin thành viên.", 401);
    const [existing] = await getDb().select(profileFields).from(memberProfiles).where(customerProfile(user.userId, demo));
    const profile = existing ?? {
      name: demo ? "" : user.fullName ?? "", phone: "", email: demo ? "" : user.email,
      birthdayDay: null, birthdayMonth: null,
    };
    return reply({ profile, registered: !!existing, accountId: user.userId, demo } satisfies MemberProfileResponse);
  }

  if (query.has("member-code")) {
    if (!canManage) return problem("Mục này dành cho tài khoản cửa hàng.", 403);
    const code = getText(query.get("member-code"), 40).toUpperCase();
    if (!MEMBER_CODE_PATTERN.test(code)) return problem("Mã thẻ thành viên không hợp lệ.");
    const [card] = await getDb().select().from(memberCards).where(eq(memberCards.code, code));
    if (!card) return problem("Không tìm thấy thẻ thành viên.", 404);
    const [points, activated] = await Promise.all([
      pointsBalance(card.customerId, demo), activatedOffers(card.customerId, demo),
    ]);
    return reply({ code: card.code, points, activated });
  }

  if (query.has("staff")) {
    if (!canManage) return problem("Bạn không có quyền quản lý đơn hàng.", 403);
    const rows = await getDb().select().from(orders).where(eq(orders.demo, false)).orderBy(desc(orders.createdAt)).limit(100);
    return reply({ orders: rows.map((row) => ({ ...visibleOrder(row), contact: row.contact })) });
  }

  const snapshot: MarketSnapshot = {
    demo, member: null,
    canManage, points: 0, orders: [], savedOffers: [], activatedOffers: [], readOffers: [],
  };
  if (!user) return reply(snapshot);

  const db = getDb();
  const [recent, activity, points, [profile]] = await Promise.all([
    db.select().from(orders).where(customerOrders(user.userId, demo)).orderBy(desc(orders.createdAt)).limit(100),
    db.select({ code: offerActivity.code, kind: offerActivity.kind }).from(offerActivity)
      .where(customerOffers(user.userId, demo)),
    pointsBalance(user.userId, demo),
    db.select({ name: memberProfiles.name }).from(memberProfiles).where(customerProfile(user.userId, demo)),
  ]);
  return reply({
    ...snapshot, points, orders: recent.map(visibleOrder),
    member: { id: user.userId, name: profile?.name ?? user.fullName ?? "Thành viên ANZ", registered: !!profile },
    savedOffers: activity.filter((row) => row.kind === "saved").map((row) => row.code),
    activatedOffers: activity.filter((row) => row.kind === "activated").map((row) => row.code),
    readOffers: activity.filter((row) => row.kind === "read").map((row) => row.code),
  } satisfies MarketSnapshot);
}

function getText(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function validPhone(phone: string) {
  const digits = phone.replace(/\D/g, "").length;
  return /^[+0-9(). -]+$/.test(phone) && digits >= 7 && digits <= 15;
}

const memberProfileInput = z.object({
  name: z.string().trim().min(1, "Hãy nhập họ và tên.").max(100, "Họ và tên được tối đa 100 ký tự."),
  phone: z.string().trim().max(32, "Số điện thoại quá dài.").refine((phone) => !phone || validPhone(phone), "Hãy kiểm tra số điện thoại."),
  email: z.string().trim().max(254, "Email quá dài.").email("Hãy nhập địa chỉ email hợp lệ."),
  birthdayDay: z.number().int().min(1).max(31).nullable(),
  birthdayMonth: z.number().int().min(1).max(12).nullable(),
}).refine(({ birthdayDay, birthdayMonth }) => (
  birthdayDay === null && birthdayMonth === null
  || birthdayDay !== null && birthdayMonth !== null && birthdayDay <= BIRTHDAY_MONTH_LENGTHS[birthdayMonth - 1]
), "Hãy chọn ngày và tháng sinh nhật hợp lệ, hoặc để trống cả hai.");

async function saveMemberProfile(input: unknown, customerId: string, demo: boolean) {
  const parsed = memberProfileInput.safeParse(input);
  if (!parsed.success) return problem(parsed.error.issues[0]?.message ?? "Hãy kiểm tra thông tin thành viên.");
  const profile = parsed.data;
  await getDb().insert(memberProfiles).values({ ...profile, customerId, demo }).onConflictDoUpdate({
    target: [memberProfiles.customerId, memberProfiles.demo], set: profile,
  });
  return reply({ profile, registered: true, accountId: customerId, demo } satisfies MemberProfileResponse);
}

function contactFor(rawContact: unknown, delivery: Delivery, demo: boolean): Contact | null {
  if (demo) return { ...demoContact, address: delivery === "delivery" ? demoContact.address : "" };
  if (!rawContact || typeof rawContact !== "object") return null;
  const raw = rawContact as Record<string, unknown>;
  const name = getText(raw.name, 100);
  const phone = getText(raw.phone, 32);
  const address = delivery === "delivery" ? getText(raw.address, 250) : "";
  const note = getText(raw.note, 400);
  if (!name || !validPhone(phone) || (delivery === "delivery" && !address)) return null;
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
  const code = getText(raw.code, 30);
  const [balance, activated] = await Promise.all([
    pointsBalance(customerId, demo),
    raw.autoApply === true && !code ? activatedOffers(customerId, demo) : [],
  ]);
  const quote = getCheckoutQuote(cleanCart(raw.cart), raw.delivery, code, balance, activated);
  if (!quote.lines.length) return problem("Giỏ hàng đang trống.");
  if (quote.offerError) return problem(quote.offerError);
  if ((typeof raw.expectedTotal === "number" && quote.total !== raw.expectedTotal)
    || (typeof raw.expectedCode === "string" && quote.code !== raw.expectedCode)) {
    return problem("Ưu đãi trong giỏ vừa thay đổi. Hãy xem lại tổng tiền trước khi đặt.", 409);
  }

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

async function getOrCreateMemberCard(customerId: string) {
  const db = getDb();
  for (let attempt = 0; attempt < 3; attempt++) {
    const [existing] = await db.select({ code: memberCards.code }).from(memberCards).where(eq(memberCards.customerId, customerId));
    if (existing) return reply(existing);

    const parts = crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase().match(/.{4}/g);
    const code = "ANZ-" + parts!.join("-");
    const [created] = await db.insert(memberCards).values({ customerId, code }).onConflictDoNothing().returning({ code: memberCards.code });
    if (created) return reply(created, 201);
  }
  return problem("Chưa mở được thẻ thành viên. Hãy thử lại.", 503);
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
  if (input.action === "member-card") return getOrCreateMemberCard(user.userId);
  if (typeof input.action === "string" && input.action.startsWith("buckme-")) return changeBuckMe(input, user.userId, demo);
  if (input.action === "save-profile") {
    if (input.accountId !== user.userId || input.demo !== demo) return problem("Phiên đã thay đổi. Hãy tải lại trang trước khi lưu.", 409);
    return saveMemberProfile(input.profile, user.userId, demo);
  }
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
  if (input.action === "save-offer" || input.action === "activate-offer") {
    const offer = offers.find(({ code }) => code === input.code);
    const kind = input.action === "save-offer" ? "saved" : "activated";
    const enabled = kind === "saved" ? input.saved : input.active;
    if (!offer || typeof enabled !== "boolean") return problem("Không tìm thấy ưu đãi.", 404);
    if (enabled && kind === "activated" && offer.code === "ANZ500" && await pointsBalance(user.userId, demo) < POINTS_GOAL) {
      return problem("Cần đạt 300 điểm để kích hoạt ưu đãi này.");
    }
    if (enabled) {
      await db.insert(offerActivity).values({ customerId: user.userId, demo, code: offer.code, kind }).onConflictDoNothing();
    } else {
      await db.delete(offerActivity).where(and(
        customerOffers(user.userId, demo), eq(offerActivity.code, offer.code), eq(offerActivity.kind, kind),
      ));
    }
    return reply({ ok: true });
  }

  return problem("Yêu cầu không hợp lệ.");
}
