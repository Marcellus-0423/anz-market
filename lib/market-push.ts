import { env } from "cloudflare:workers";
import { and, asc, eq, gt, lte } from "drizzle-orm";
import { getDb } from "../db";
import { pushCampaigns, pushDevices } from "../db/schema";
import { formatNumber, orderStatus, type CustomerOrder, type Offer } from "./market";
import type { CampaignSummary } from "./notification-types";
import { readVapidKey, sendWebPush, type DeviceAddress, type PushMessage, type VapidKey } from "./web-push";

const campaignBatchSize = 16;

export async function deliverToDevice(key: VapidKey, device: DeviceAddress, message: PushMessage, origin: string) {
  const result = await sendWebPush(key, device, message, origin);
  if (result === "expired") {
    await getDb().delete(pushDevices).where(and(
      eq(pushDevices.endpoint, device.endpoint),
      eq(pushDevices.p256dh, device.p256dh),
    ));
  }
  return result;
}

export async function notifyOrderStatus(order: CustomerOrder, customerId: string, demo: boolean, origin: string) {
  const key = readVapidKey(env.WEB_PUSH_JWK);
  if (!key) return;
  const devices = await getDb().select().from(pushDevices)
    .where(and(eq(pushDevices.customerId, customerId), eq(pushDevices.orders, true)));
  if (!devices.length) return;
  const title = demo ? "Đơn thử " + orderStatus(order).toLowerCase() : "Đơn hàng " + orderStatus(order).toLowerCase();
  const body = order.pointsEarned > 0
    ? "Bạn đã được cộng " + formatNumber(order.pointsEarned) + " điểm. Chạm để xem đơn."
    : "Chạm để xem trạng thái đơn trên ANZ MARKET.";
  const message: PushMessage = { kind: "order", id: order.id, title, body, tag: "order-" + order.id };
  await Promise.allSettled(devices.map((device) => deliverToDevice(key, device, message, origin)));
}

export function asCampaignSummary(campaign: typeof pushCampaigns.$inferSelect): CampaignSummary {
  const { code, done, delivered, failed } = campaign;
  return { code, done, delivered, failed };
}

export async function sendOfferBatch(offer: Offer, key: VapidKey, origin: string): Promise<CampaignSummary | null> {
  const db = getDb();
  const now = Date.now();
  await db.insert(pushCampaigns).values({ code: offer.code, createdAt: now }).onConflictDoNothing();
  const lease = now + 30_000;
  const [campaign] = await db.update(pushCampaigns).set({ busyUntil: lease }).where(and(
    eq(pushCampaigns.code, offer.code),
    eq(pushCampaigns.done, false),
    lte(pushCampaigns.busyUntil, now),
  )).returning();

  if (!campaign) {
    const [existing] = await db.select().from(pushCampaigns).where(eq(pushCampaigns.code, offer.code));
    return existing?.done ? asCampaignSummary(existing) : null;
  }

  const owned = and(eq(pushCampaigns.code, offer.code), eq(pushCampaigns.busyUntil, lease));
  try {
    const rows = await db.select().from(pushDevices).where(and(
      eq(pushDevices.offers, true),
      gt(pushDevices.endpoint, campaign.cursor),
      lte(pushDevices.createdAt, campaign.createdAt),
    )).orderBy(asc(pushDevices.endpoint)).limit(campaignBatchSize + 1);
    const devices = rows.slice(0, campaignBatchSize);
    const message: PushMessage = {
      kind: "offer", title: offer.title, body: offer.description, tag: "offer-" + offer.code,
    };
    const results = await Promise.allSettled(devices.map((device) => deliverToDevice(key, device, message, origin)));
    const [updated] = await db.update(pushCampaigns).set({
      cursor: devices.at(-1)?.endpoint ?? campaign.cursor,
      done: rows.length <= campaignBatchSize,
      delivered: campaign.delivered + results.filter((result) => result.status === "fulfilled" && result.value === "delivered").length,
      failed: campaign.failed + results.filter((result) => result.status === "rejected" || result.value !== "delivered").length,
      busyUntil: 0,
    }).where(owned).returning();
    return updated ? asCampaignSummary(updated) : null;
  } catch (error) {
    await db.update(pushCampaigns).set({ busyUntil: 0 }).where(owned);
    throw error;
  }
}
