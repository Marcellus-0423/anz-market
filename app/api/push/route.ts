import { env } from "cloudflare:workers";
import { and, count, eq, lte } from "drizzle-orm";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "../../../db";
import { pushCampaigns, pushDevices } from "../../../db/schema";
import { offers } from "../../../lib/market";
import { asCampaignSummary, deliverToDevice, sendOfferBatch } from "../../../lib/market-push";
import { storeSettings } from "../../../lib/store-settings";
import { publicVapidKey, readPushDevice, readVapidKey, supportedPushEndpoint } from "../../../lib/web-push";

export const dynamic = "force-dynamic";

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

function problem(message: string, status = 400) {
  return reply({ message }, status);
}

export async function GET(request: Request) {
  const key = readVapidKey(env.WEB_PUSH_JWK);
  if (new URL(request.url).searchParams.has("campaigns")) {
    const user = await getChatGPTUser();
    if (!storeSettings(user?.email).canManage) return problem("Mục này dành cho tài khoản cửa hàng.", 403);
    const campaigns = await getDb().select().from(pushCampaigns);
    return reply({ campaigns: campaigns.map(asCampaignSummary) });
  }
  return reply({ publicKey: key ? publicVapidKey(key) : null });
}

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return problem("Yêu cầu không hợp lệ.", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return problem("Yêu cầu không hợp lệ.", 415);

  const user = await getChatGPTUser();
  if (!user) return problem("Đăng nhập để quản lý thông báo.", 401);

  let input: Record<string, unknown>;
  try {
    const body = await request.text();
    if (body.length > 8192) return problem("Yêu cầu quá dài.", 413);
    input = JSON.parse(body);
    if (!input || typeof input !== "object" || Array.isArray(input)) return problem("Yêu cầu không hợp lệ.");
  } catch {
    return problem("Yêu cầu không hợp lệ.");
  }

  const key = readVapidKey(env.WEB_PUSH_JWK);
  const origin = new URL(request.url).origin;
  if (input.action === "send-offer") {
    if (!storeSettings(user.email).canManage) return problem("Mục này dành cho tài khoản cửa hàng.", 403);
    if (!key) return problem("Dịch vụ thông báo chưa sẵn sàng.", 503);
    const offer = offers.find(({ code }) => code === input.code);
    if (!offer) return problem("Không tìm thấy ưu đãi.", 404);
    const campaign = await sendOfferBatch(offer, key, origin);
    return campaign ? reply({ campaign }) : problem("Đợt gửi đang được xử lý. Hãy thử lại sau.", 409);
  }

  const db = getDb();
  if (input.action === "register") {
    if (!key) return problem("Dịch vụ thông báo chưa sẵn sàng.", 503);
    const device = await readPushDevice(input.device);
    if (!device) return problem("Thiết bị chưa hỗ trợ thông báo của cửa hàng.");
    const orderUpdates = input.orders === true;
    const offerUpdates = input.offers === true;
    if (!orderUpdates && !offerUpdates) return problem("Hãy chọn ít nhất một loại thông báo.");
    const owner = eq(pushDevices.customerId, user.userId);
    const [current] = await db.select().from(pushDevices).where(eq(pushDevices.endpoint, device.endpoint)).limit(1);
    const belongsToUser = current?.customerId === user.userId;
    if (!belongsToUser) {
      const [limit] = await db.select({ devices: count() }).from(pushDevices).where(owner);
      if (limit.devices >= 8) return problem("Tài khoản đã bật thông báo trên 8 thiết bị. Hãy tắt trên một thiết bị cũ trước.", 409);
    }
    const [registered] = await db.insert(pushDevices).values({
      ...device, customerId: user.userId, orders: orderUpdates, offers: offerUpdates, createdAt: Date.now(),
    }).onConflictDoUpdate({
      target: pushDevices.endpoint,
      set: {
        customerId: user.userId, p256dh: device.p256dh, auth: device.auth, orders: orderUpdates, offers: offerUpdates,
        createdAt: belongsToUser && current ? current.createdAt : Date.now(),
      },
      setWhere: belongsToUser ? owner : and(eq(pushDevices.p256dh, device.p256dh), eq(pushDevices.auth, device.auth)),
    }).returning();
    if (!registered) return problem("Đăng ký thiết bị đã thay đổi. Hãy mở lại trang để thử tiếp.", 409);
    return reply({ preferences: { orders: registered.orders, offers: registered.offers } });
  }

  if (!supportedPushEndpoint(input.endpoint)) return problem("Thông tin thiết bị không hợp lệ.");
  const owned = and(eq(pushDevices.endpoint, input.endpoint), eq(pushDevices.customerId, user.userId));

  if (input.action === "check") {
    const [device] = await db.select({ orders: pushDevices.orders, offers: pushDevices.offers }).from(pushDevices).where(owned);
    return reply({ preferences: device ?? null });
  }
  if (input.action === "disable") {
    await db.delete(pushDevices).where(owned);
    return reply({ ok: true });
  }
  if (input.action === "test") {
    if (!key) return problem("Dịch vụ thông báo chưa sẵn sàng.", 503);
    const now = Date.now();
    const [device] = await db.update(pushDevices).set({ lastTestAt: now })
      .where(and(owned, lte(pushDevices.lastTestAt, now - 30_000))).returning();
    if (!device) return problem("Hãy bật thông báo trên máy này hoặc chờ 30 giây trước khi thử lại.", 409);
    const sent = await deliverToDevice(key, device, {
      kind: "test", title: "Thông báo thử · ANZ MARKET", body: "Thiết bị của bạn đã nhận được thông báo từ cửa hàng.", tag: "anz-market-test",
    }, origin);
    if (sent === "expired") return problem("Đăng ký thông báo đã hết hạn. Hãy tắt và bật lại trên máy này.", 410);
    if (sent !== "delivered") return problem("Chưa gửi được thông báo thử. Hãy thử lại sau.", 502);
    return reply({ ok: true });
  }

  return problem("Yêu cầu không hợp lệ.");
}
