import { env, waitUntil } from "cloudflare:workers";
import { and, desc, eq, isNull, notExists, sql } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser, type ChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { memberCards, memberProfiles, offerActivity, orders, referralCodes, referralCredits } from "../../../db/schema";
import { notifyOrderStatus } from "../../../lib/market-push";
import { canManageStore } from "../../../lib/store-settings";
import { getGiftWallet, giftWalletAction } from "../../../lib/gift-wallet-server";
import { problem, reply } from "../../../lib/market-response";
import { getOrCreateMemberCard, memberCardQr, pointsBalance, pointsBalanceQuery } from "../../../lib/member-card";
import { creditsFor, getReferralCode } from "../../../lib/member-referrals";
import { walletIssuer } from "../../../lib/wallet/issuer";
import {
  cleanCart, formatNumber, getQuote, nextStatuses, offers, REFERRAL_CODE_PATTERN, REFERRAL_POINTS,
  type Contact, type CustomerOrder, type Delivery, type MarketSnapshot, type OrderStatus,
} from "../../../lib/market";
import { BIRTHDAY_MONTH_LENGTHS, readMemberCode, validPhone, type MemberProfileResponse } from "../../../lib/member-profile";
import { previewMemberLink, saveLinkedProfile } from "../../../lib/member-link";
import { sellerAvailable } from "../../../lib/nexdo-seller";
import { contactErrors } from "../../../lib/checkout-contact";
import { guestOrderOwner } from "../../../lib/guest-orders";

export const dynamic = "force-dynamic";

function customerOrders(customerId: string) {
  return and(eq(orders.customerId, customerId), eq(orders.demo, false));
}

function customerOffers(customerId: string) {
  return and(eq(offerActivity.customerId, customerId), eq(offerActivity.demo, false));
}

function customerProfile(customerId: string) {
  return and(eq(memberProfiles.customerId, customerId), eq(memberProfiles.demo, false));
}

const profileFields = {
  name: memberProfiles.name, phone: memberProfiles.phone, email: memberProfiles.email,
  birthdayDay: memberProfiles.birthdayDay, birthdayMonth: memberProfiles.birthdayMonth,
};

async function activatedOffers(customerId: string) {
  const rows = await getDb().select({ code: offerActivity.code }).from(offerActivity)
    .where(and(customerOffers(customerId), eq(offerActivity.kind, "activated")));
  return offers.filter((offer) => rows.some(({ code }) => code === offer.code)).map(({ code }) => code);
}

function visibleOrder(order: typeof orders.$inferSelect): CustomerOrder {
  const { id, status, delivery, quote, pointsEarned, createdAt, updatedAt } = order;
  return { id, status, delivery, quote, pointsEarned, createdAt, updatedAt };
}

async function recentOrders(customerId: string) {
  const rows = await getDb().select().from(orders).where(customerOrders(customerId)).orderBy(desc(orders.createdAt)).limit(100);
  return rows.map(visibleOrder);
}

export async function GET(request: Request) {
  const user = await getChatGPTUser();
  const canManage = canManageStore(user?.email);
  const query = new URL(request.url).searchParams;

  if (query.has("gift-wallet")) return reply(await getGiftWallet(user?.userId));

  if (query.has("profile")) {
    if (!user) return problem("Đăng nhập để xem thông tin thành viên.", 401);
    const [existing] = await getDb().select({ profile: profileFields, sellerId: memberProfiles.sellerCustomerId })
      .from(memberProfiles).where(customerProfile(user.userId));
    const profile = existing?.profile ?? {
      name: user.fullName ?? "", phone: "", email: user.email,
      birthdayDay: null, birthdayMonth: null,
    };
    return reply({ profile, registered: !!existing, linked: !!existing?.sellerId, accountId: user.userId, demo: false } satisfies MemberProfileResponse);
  }

  if (query.has("member-code")) {
    if (!canManage) return problem("Mục này dành cho tài khoản cửa hàng.", 403);
    const code = readMemberCode(query.get("member-code"));
    if (!code) return problem("Mã thẻ thành viên không hợp lệ.");
    const [card] = await getDb().select().from(memberCards).where(eq(memberCards.code, code));
    if (!card) return problem("Không tìm thấy thẻ thành viên.", 404);
    const [points, activated] = await Promise.all([
      pointsBalance(card.customerId), activatedOffers(card.customerId),
    ]);
    return reply({ code: card.code, points, activated });
  }

  if (query.has("staff")) {
    if (!canManage) return problem("Bạn không có quyền quản lý đơn hàng.", 403);
    const rows = await getDb().select().from(orders).where(eq(orders.demo, false)).orderBy(desc(orders.createdAt)).limit(100);
    return reply({ orders: rows.map((row) => ({ ...visibleOrder(row), contact: row.contact })) });
  }

  const snapshot: MarketSnapshot = {
    demo: false, member: null, memberSyncAvailable: sellerAvailable(),
    canManage, points: 0, orders: [], referralCredits: [], savedOffers: [], activatedOffers: [], readOffers: [],
  };
  if (!user) {
    const guest = await guestOrderOwner(request);
    if (guest) snapshot.orders = await recentOrders(guest);
    return reply(snapshot);
  }

  const db = getDb();
  const [recent, activity, points, [profile], referralCode, credits] = await Promise.all([
    recentOrders(user.userId),
    db.select({ code: offerActivity.code, kind: offerActivity.kind }).from(offerActivity)
      .where(customerOffers(user.userId)),
    pointsBalance(user.userId),
    db.select({ name: memberProfiles.name, phone: memberProfiles.phone, email: memberProfiles.email }).from(memberProfiles).where(customerProfile(user.userId)),
    getReferralCode(user.userId),
    db.select({ id: referralCredits.id, points: referralCredits.points, createdAt: referralCredits.createdAt })
      .from(referralCredits).where(creditsFor(user.userId)).orderBy(desc(referralCredits.createdAt), desc(referralCredits.id)).limit(100),
  ]);
  return reply({
    ...snapshot, points, orders: recent, referralCredits: credits,
    member: {
      id: user.userId, name: profile?.name ?? user.fullName ?? "Thành viên ANZ", phone: profile?.phone,
      email: profile?.email ?? user.email, registered: !!profile, referralCode,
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
    "Mã giới thiệu gồm ANZ- và 8 ký tự phía sau.").optional(),
}).refine(({ birthdayDay, birthdayMonth }) => (
  birthdayDay === null && birthdayMonth === null
  || birthdayDay !== null && birthdayMonth !== null && birthdayDay <= BIRTHDAY_MONTH_LENGTHS[birthdayMonth - 1]
), "Hãy chọn ngày và tháng sinh nhật hợp lệ, hoặc để trống cả hai.");

async function saveMemberProfile(input: Record<string, unknown>, user: ChatGPTUser) {
  const customerId = user.userId;
  const parsed = memberProfileInput.safeParse(input.profile);
  if (!parsed.success) return problem(parsed.error.issues[0]?.message ?? "Hãy kiểm tra thông tin thành viên.");
  const { referralCode, ...profile } = parsed.data;
  const db = getDb();
  const [existing] = await db.select({ sellerId: memberProfiles.sellerCustomerId, profile: profileFields })
    .from(memberProfiles).where(customerProfile(customerId));
  if ("pendingLink" in input || existing?.sellerId) {
    if (referralCode) return problem("Mã giới thiệu chỉ áp dụng khi đăng ký thành viên lần đầu.", 409);
    // A lost response after a successful link must not submit another edit to Seller.
    if (existing?.sellerId && input.pendingLink && typeof input.pendingLink === "object" && "cardCode" in input.pendingLink
      && Object.entries(profile).every(([key, value]) => existing.profile[key as keyof typeof profile] === value)) {
      const [card] = await db.select().from(memberCards).where(eq(memberCards.customerId, customerId));
      if (card && card.code === readMemberCode(input.pendingLink.cardCode)) {
        return reply({ profile, registered: true, linked: true, accountId: customerId, demo: false } satisfies MemberProfileResponse);
      }
    }
    if (!!existing?.sellerId !== (input.linked === true)) return problem("Phiên đã thay đổi. Hãy tải lại trang trước khi lưu.", 409);
    return saveLinkedProfile(user, profile, input.pendingLink, existing?.sellerId ?? null);
  }
  const insertProfile = db.insert(memberProfiles).values({ ...profile, customerId, demo: false });
  const saved = (value: typeof profile, referralPoints?: number) => reply({
    profile: value, registered: true, accountId: customerId, demo: false, referralPoints,
  } satisfies MemberProfileResponse);
  if (!referralCode) {
    const [written] = await insertProfile.onConflictDoUpdate({
      target: [memberProfiles.customerId, memberProfiles.demo], set: profile, setWhere: isNull(memberProfiles.sellerCustomerId),
    }).returning({ id: memberProfiles.customerId });
    if (!written) return problem("Phiên đã thay đổi. Hãy tải lại trang trước khi lưu.", 409);
    return saved(profile);
  }

  const matchingCode = and(eq(referralCodes.code, referralCode), eq(referralCodes.demo, false));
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
      db.select({ id: memberProfiles.customerId }).from(memberProfiles).where(customerProfile(customerId)),
    )))).onConflictDoNothing(),
    insertProfile.onConflictDoNothing(),
    db.select({ profile: profileFields, points: referralCredits.points }).from(memberProfiles).innerJoin(referralCredits, and(
      eq(referralCredits.inviteeId, memberProfiles.customerId), eq(referralCredits.demo, memberProfiles.demo),
    )).where(and(customerProfile(customerId), eq(referralCredits.referrerId, inviter.id))),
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

async function createOrder(raw: Record<string, unknown>, customerId: string, isMember: boolean) {
  const requestId = getText(raw.requestId, 50);
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(requestId)) return problem("Mã yêu cầu đặt hàng không hợp lệ.");
  const db = getDb();
  const requestOrder = and(customerOrders(customerId), eq(orders.requestId, requestId));
  const [existing] = await db.select().from(orders).where(requestOrder).limit(1);
  async function orderReply(order: typeof orders.$inferSelect, status = 200) {
    return reply({ order: visibleOrder(order), contact: order.contact, points: isMember ? await pointsBalance(customerId) : 0 }, status);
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
  const canRedeem = cost ? sql`${pointsBalanceQuery(customerId)} >= ${cost}` : sql`1`;
  const result = await db.run(sql`
    insert into ${orders} (id, customer_id, request_id, demo, status, delivery, contact, quote, points_earned, created_at, updated_at)
    select ${id}, ${customerId}, ${requestId}, 0, 'new', ${raw.delivery},
           ${JSON.stringify(contact)}, ${JSON.stringify(quote)}, 0, ${now}, ${now}
    where ${canRedeem}
    on conflict(customer_id, demo, request_id) do nothing
  `);
  const [order] = await db.select().from(orders).where(requestOrder).limit(1);
  if (!order) return problem(`Số dư không đủ ${formatNumber(cost)} điểm. Hãy xem lại mức đổi điểm.`, 409);
  return orderReply(order, result.meta.changes ? 201 : 200);
}

async function changeOrderStatus(raw: Record<string, unknown>, origin: string) {
  const db = getDb();
  const id = getText(raw.id, 30);
  const condition = and(eq(orders.id, id), eq(orders.demo, false));
  const [order] = await db.select().from(orders).where(condition).limit(1);
  if (!order) return problem("Không tìm thấy đơn hàng.", 404);

  const status = raw.status as OrderStatus;
  if (order.status === status) return reply({ order: visibleOrder(order) });
  if (!nextStatuses[order.status].includes(status)) return problem("Trạng thái đơn hàng đã thay đổi. Hãy tải lại và thử lại.", 409);

  const [updated] = await db.update(orders).set({
    status, pointsEarned: status === "completed" ? order.quote.points : 0, updatedAt: new Date().toISOString(),
  }).where(and(condition, eq(orders.status, order.status))).returning();
  if (!updated) return problem("Trạng thái đơn hàng đã thay đổi. Hãy tải lại và thử lại.", 409);
  waitUntil(notifyOrderStatus(updated, updated.customerId, origin).catch(() => {
    console.warn("Order notification delivery incomplete.");
  }));
  return reply({ order: visibleOrder(updated) });
}

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return problem("Yêu cầu không hợp lệ.", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return problem("Yêu cầu không hợp lệ.", 415);
  if (Number(request.headers.get("content-length")) > 16_384) return problem("Yêu cầu quá dài.", 413);

  const user = await getChatGPTUser();
  const canManage = canManageStore(user?.email);
  let input: Record<string, unknown>;
  try {
    const body = await request.text();
    if (body.length > 16_384) return problem("Yêu cầu quá dài.", 413);
    input = JSON.parse(body);
    if (!input || typeof input !== "object" || Array.isArray(input)) return problem("Yêu cầu không hợp lệ.");
  } catch {
    return problem("Yêu cầu không hợp lệ.");
  }

  // A checkout or wallet left open before launch must never turn a trial into a real transaction.
  if ("demo" in input && input.demo !== false) return problem("Phiên đã thay đổi. Hãy tải lại trang trước khi tiếp tục.", 409);
  if (input.action === "order") {
    if ("accountId" in input && input.accountId !== (user?.userId ?? null)) {
      return problem("Phiên đặt hàng đã thay đổi. Hãy xem lại đơn trước khi xác nhận.", 409);
    }
    const customerId = user?.userId ?? await guestOrderOwner(request);
    if (!customerId) return problem("Hãy tải lại trang và thử đặt hàng lại.", 401);
    return createOrder(input, customerId, !!user);
  }
  if (!user) return problem("Vui lòng đăng nhập để tiếp tục.", 401);
  if (typeof input.action === "string" && input.action.startsWith("gift-")) {
    return giftWalletAction(input, { customerId: user.userId, canManage });
  }
  if (input.action === "member-card") {
    const card = await getOrCreateMemberCard(user.userId);
    if (!card) return problem("Chưa mở được thẻ thành viên. Hãy thử lại.", 503);
    return reply({
      code: card.code, qr: memberCardQr(new URL(request.url).origin, card.code), walletAvailable: !!walletIssuer(env),
    }, card.created ? 201 : 200);
  }
  if (input.action === "save-profile" || input.action === "lookup-profile") {
    if (input.accountId !== user.userId) return problem("Phiên đã thay đổi. Hãy tải lại trang trước khi lưu.", 409);
    return input.action === "lookup-profile" ? previewMemberLink(user, input.cardCode) : saveMemberProfile(input, user);
  }
  if (input.action === "update-order") {
    if (!canManage) return problem("Bạn không có quyền cập nhật đơn này.", 403);
    return changeOrderStatus(input, new URL(request.url).origin);
  }

  const db = getDb();
  if (input.action === "read-offers") {
    await db.insert(offerActivity).values(offers.map(({ code }) => ({
      customerId: user.userId, demo: false, code, kind: "read" as const,
    }))).onConflictDoNothing();
    return reply({ ok: true });
  }
  if (input.action === "save-offer" || input.action === "activate-offer") {
    const offer = offers.find(({ code }) => code === input.code);
    const kind = input.action === "save-offer" ? "saved" : "activated";
    const enabled = kind === "saved" ? input.saved : input.active;
    if (!offer || typeof enabled !== "boolean") return problem("Không tìm thấy ưu đãi.", 404);
    if (enabled && kind === "activated" && "pointsCost" in offer && await pointsBalance(user.userId) < offer.pointsCost) {
      return problem(`Cần ${formatNumber(offer.pointsCost)} điểm để kích hoạt ưu đãi này.`);
    }
    if (enabled) {
      await db.insert(offerActivity).values({ customerId: user.userId, demo: false, code: offer.code, kind }).onConflictDoNothing();
    } else {
      await db.delete(offerActivity).where(and(
        customerOffers(user.userId), eq(offerActivity.code, offer.code), eq(offerActivity.kind, kind),
      ));
    }
    return reply({ ok: true });
  }

  return problem("Yêu cầu không hợp lệ.");
}
