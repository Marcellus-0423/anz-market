import { env, waitUntil } from "cloudflare:workers";
import { and, desc, eq, notExists, sql } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { memberCards, memberProfiles, offerActivity, orders, referralCodes, referralCredits } from "../../../db/schema";
import { notifyOrderStatus } from "../../../lib/market-push";
import { storeSettings } from "../../../lib/store-settings";
import { getGiftWallet, giftWalletAction } from "../../../lib/gift-wallet-server";
import { problem, reply } from "../../../lib/market-response";
import { getOrCreateMemberCard, memberCardQr, pointsBalance, pointsBalanceQuery } from "../../../lib/member-card";
import { creditsFor, getReferralCode } from "../../../lib/member-referrals";
import { walletIssuer } from "../../../lib/wallet/issuer";
import {
  cleanCart, formatNumber, getQuote, MEMBER_CODE_PATTERN, nextStatuses, offers, REFERRAL_CODE_PATTERN, REFERRAL_POINTS,
  type Contact, type CustomerOrder, type Delivery, type MarketSnapshot, type OrderStatus,
} from "../../../lib/market";
import { BIRTHDAY_MONTH_LENGTHS, validPhone, type MemberProfileResponse } from "../../../lib/member-profile";
import { contactErrors } from "../../../lib/checkout-contact";
import { guestOrderOwner } from "../../../lib/guest-orders";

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
  return offers.filter((offer) => rows.some(({ code }) => code === offer.code)).map(({ code }) => code);
}

function visibleOrder(order: typeof orders.$inferSelect): CustomerOrder {
  const { id, status, delivery, quote, pointsEarned, createdAt, updatedAt } = order;
  return { id, status, delivery, quote, pointsEarned, createdAt, updatedAt };
}

async function recentOrders(customerId: string, demo: boolean) {
  const rows = await getDb().select().from(orders).where(customerOrders(customerId, demo)).orderBy(desc(orders.createdAt)).limit(100);
  return rows.map(visibleOrder);
}

export async function GET(request: Request) {
  const user = await getChatGPTUser();
  const { demo, canManage } = storeSettings(user?.email);
  const query = new URL(request.url).searchParams;

  if (query.has("gift-wallet")) return reply(await getGiftWallet(user?.userId, demo));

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
    canManage, points: 0, orders: [], referralCredits: [], savedOffers: [], activatedOffers: [], readOffers: [],
  };
  if (!user) {
    const guest = await guestOrderOwner(request);
    if (guest) snapshot.orders = await recentOrders(guest, demo);
    return reply(snapshot);
  }

  const db = getDb();
  const [recent, activity, points, [profile], referralCode, credits] = await Promise.all([
    recentOrders(user.userId, demo),
    db.select({ code: offerActivity.code, kind: offerActivity.kind }).from(offerActivity)
      .where(customerOffers(user.userId, demo)),
    pointsBalance(user.userId, demo),
    db.select({ name: memberProfiles.name, phone: memberProfiles.phone, email: memberProfiles.email }).from(memberProfiles).where(customerProfile(user.userId, demo)),
    getReferralCode(user.userId, demo),
    db.select({ id: referralCredits.id, points: referralCredits.points, createdAt: referralCredits.createdAt })
      .from(referralCredits).where(creditsFor(user.userId, demo)).orderBy(desc(referralCredits.createdAt), desc(referralCredits.id)).limit(100),
  ]);
  return reply({
    ...snapshot, points, orders: recent, referralCredits: credits,
    member: {
      id: user.userId, name: profile?.name ?? user.fullName ?? "Thành viên ANZ", phone: profile?.phone,
      email: profile?.email ?? (demo ? undefined : user.email), registered: !!profile, referralCode,
    },
    savedOffers: activity.filter((row) => row.kind === "saved").map((row) => row.code),
    activatedOffers: activity.filter((row) => row.kind === "activated").map((row) => row.code),
    readOffers: activity.filter((row) => row.kind === "read").map((row) => row.code),
  } satisfies MarketSnapshot);
}

function getText(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

const memberProfileInput = z.object({
  name: z.string().trim().min(1, "Hãy nhập họ và tên.").max(100, "Họ và tên được tối đa 100 ký tự."),
  phone: z.string().trim().max(32, "Số điện thoại quá dài.").refine((phone) => !phone || validPhone(phone), "Hãy kiểm tra số điện thoại."),
  email: z.string().trim().max(254, "Email quá dài.").email("Hãy nhập địa chỉ email hợp lệ."),
  birthdayDay: z.number().int().min(1).max(31).nullable(),
  birthdayMonth: z.number().int().min(1).max(12).nullable(),
  referralCode: z.string().trim().toUpperCase().refine((code) => !code || REFERRAL_CODE_PATTERN.test(code),
    "Hãy kiểm tra mã giới thiệu, ví dụ ANZ-1234ABCD.").optional(),
}).refine(({ birthdayDay, birthdayMonth }) => (
  birthdayDay === null && birthdayMonth === null
  || birthdayDay !== null && birthdayMonth !== null && birthdayDay <= BIRTHDAY_MONTH_LENGTHS[birthdayMonth - 1]
), "Hãy chọn ngày và tháng sinh nhật hợp lệ, hoặc để trống cả hai.");

async function saveMemberProfile(input: unknown, customerId: string, demo: boolean) {
  const parsed = memberProfileInput.safeParse(input);
  if (!parsed.success) return problem(parsed.error.issues[0]?.message ?? "Hãy kiểm tra thông tin thành viên.");
  const { referralCode, ...profile } = parsed.data;
  const db = getDb();
  const insertProfile = db.insert(memberProfiles).values({ ...profile, customerId, demo });
  const saved = (value: typeof profile, referralPoints?: number) => reply({
    profile: value, registered: true, accountId: customerId, demo, referralPoints,
  } satisfies MemberProfileResponse);
  if (!referralCode) {
    await insertProfile.onConflictDoUpdate({ target: [memberProfiles.customerId, memberProfiles.demo], set: profile });
    return saved(profile);
  }

  const matchingCode = and(eq(referralCodes.code, referralCode), eq(referralCodes.demo, demo));
  const [inviter] = await db.select({ id: referralCodes.customerId }).from(referralCodes).where(matchingCode);
  if (!inviter) return problem("Không tìm thấy mã giới thiệu. Hãy kiểm tra lại mã của bạn bè.");
  if (inviter.id === customerId) return problem("Bạn chỉ có thể đăng ký bằng mã giới thiệu của người khác.");

  // Claim the first registration and create its profile in one D1 transaction.
  // A retry with the same inviter returns the saved profile without crediting again.
  const [, , [registered]] = await db.batch([
    db.insert(referralCredits).select(db.select({
      id: sql<number>`null`.as("id"), inviteeId: sql<string>`${customerId}`.as("invitee_id"), referrerId: referralCodes.customerId,
      demo: referralCodes.demo, points: sql<number>`${REFERRAL_POINTS}`.as("points"), createdAt: sql<string>`${new Date().toISOString()}`.as("created_at"),
    }).from(referralCodes).where(and(matchingCode, notExists(
      db.select({ id: memberProfiles.customerId }).from(memberProfiles).where(customerProfile(customerId, demo)),
    )))).onConflictDoNothing(),
    insertProfile.onConflictDoNothing(),
    db.select({ profile: profileFields, points: referralCredits.points }).from(memberProfiles).innerJoin(referralCredits, and(
      eq(referralCredits.inviteeId, memberProfiles.customerId), eq(referralCredits.demo, memberProfiles.demo),
    )).where(and(customerProfile(customerId, demo), eq(referralCredits.referrerId, inviter.id))),
  ]);
  return registered ? saved(registered.profile, registered.points) : problem("Mã giới thiệu chỉ áp dụng khi đăng ký thành viên lần đầu.", 409);
}

function contactFor(rawContact: unknown, delivery: Delivery): Contact {
  const raw = (rawContact && typeof rawContact === "object" ? rawContact : {}) as Record<string, unknown>;
  function field(key: keyof Contact) {
    const value = raw[key];
    return typeof value === "string" ? value.trim() : "";
  }
  return {
    name: field("name"), phone: field("phone"), email: field("email"), note: field("note"),
    postalCode: delivery === "delivery" ? field("postalCode") : "",
    city: delivery === "delivery" ? field("city") : "",
    address: delivery === "delivery" ? field("address") : "",
  };
}

async function createOrder(raw: Record<string, unknown>, customerId: string, demo: boolean, isMember: boolean) {
  const requestId = getText(raw.requestId, 50);
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(requestId)) return problem("Mã yêu cầu đặt hàng không hợp lệ.");
  const db = getDb();
  const requestOrder = and(customerOrders(customerId, demo), eq(orders.requestId, requestId));
  const [existing] = await db.select().from(orders).where(requestOrder).limit(1);
  async function orderReply(order: typeof orders.$inferSelect, status = 200) {
    return reply({ order: visibleOrder(order), contact: order.contact, points: isMember ? await pointsBalance(customerId, demo) : 0 }, status);
  }
  if (existing) return orderReply(existing);

  if (raw.delivery !== "pickup" && raw.delivery !== "delivery") return problem("Hãy chọn cách nhận hàng.");
  const contact = contactFor(raw.contact, raw.delivery);
  const [contactError] = Object.values(contactErrors(contact, raw.delivery));
  if (contactError) return problem(contactError);
  const code = getText(raw.code, 30);
  const quote = getQuote(cleanCart(raw.cart), raw.delivery, code, isMember ? undefined : 0);
  if (!isMember) quote.points = 0;
  if (!quote.lines.length) return problem("Giỏ hàng đang trống.");
  if (quote.offerError) return problem(quote.offerError);
  if ((typeof raw.expectedTotal === "number" && quote.total !== raw.expectedTotal)
    || (typeof raw.expectedCode === "string" && quote.code !== raw.expectedCode)) {
    return problem("Ưu đãi trong giỏ vừa thay đổi. Hãy xem lại tổng tiền trước khi đặt.", 409);
  }

  const now = new Date().toISOString();
  const id = "ANZ-" + crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  const cost = quote.pointsRedeemed ?? 0;
  // The new order is the debit. Check the balance in the same write so two devices cannot spend it twice.
  const canRedeem = cost ? sql`${pointsBalanceQuery(customerId, demo)} >= ${cost}` : sql`1`;
  const result = await db.run(sql`
    insert into ${orders} (id, customer_id, request_id, demo, status, delivery, contact, quote, points_earned, created_at, updated_at)
    select ${id}, ${customerId}, ${requestId}, ${Number(demo)}, 'new', ${raw.delivery},
           ${JSON.stringify(contact)}, ${JSON.stringify(quote)}, 0, ${now}, ${now}
    where ${canRedeem}
    on conflict(customer_id, demo, request_id) do nothing
  `);
  const [order] = await db.select().from(orders).where(requestOrder).limit(1);
  if (!order) return problem(`Số dư không đủ ${formatNumber(cost)} điểm. Hãy xem lại mức đổi điểm.`, 409);
  return orderReply(order, result.meta.changes ? 201 : 200);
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
  const { demo, canManage } = storeSettings(user?.email);
  let input: Record<string, unknown>;
  try {
    const body = await request.text();
    if (body.length > 16_384) return problem("Yêu cầu quá dài.", 413);
    input = JSON.parse(body);
    if (!input || typeof input !== "object" || Array.isArray(input)) return problem("Yêu cầu không hợp lệ.");
  } catch {
    return problem("Yêu cầu không hợp lệ.");
  }

  if (input.action === "order") {
    if (("accountId" in input && input.accountId !== (user?.userId ?? null)) || ("demo" in input && input.demo !== demo)) {
      return problem("Phiên đặt hàng đã thay đổi. Hãy xem lại đơn trước khi xác nhận.", 409);
    }
    const customerId = user?.userId ?? await guestOrderOwner(request);
    if (!customerId) return problem("Hãy tải lại trang và thử đặt hàng lại.", 401);
    return createOrder(input, customerId, demo, !!user);
  }
  if (!user) return problem("Vui lòng đăng nhập để tiếp tục.", 401);
  if (typeof input.action === "string" && input.action.startsWith("gift-")) {
    return giftWalletAction(input, { customerId: user.userId, demo, canManage });
  }
  if (input.action === "member-card") {
    const card = await getOrCreateMemberCard(user.userId);
    if (!card) return problem("Chưa mở được thẻ thành viên. Hãy thử lại.", 503);
    return reply({
      code: card.code, qr: memberCardQr(new URL(request.url).origin, card.code), walletAvailable: !!walletIssuer(env),
    }, card.created ? 201 : 200);
  }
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
    if (enabled && kind === "activated" && "pointsCost" in offer && await pointsBalance(user.userId, demo) < offer.pointsCost) {
      return problem(`Cần ${formatNumber(offer.pointsCost)} điểm để kích hoạt ưu đãi này.`);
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
