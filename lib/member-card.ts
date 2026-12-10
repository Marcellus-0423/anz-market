import { and, eq, sum } from "drizzle-orm";
import { getDb } from "../db";
import { memberCards, orders } from "../db/schema";
import { DEMO_POINTS } from "./market";

export async function pointsBalance(customerId: string, demo: boolean) {
  const [total] = await getDb().select({ points: sum(orders.pointsEarned) }).from(orders)
    .where(and(eq(orders.customerId, customerId), eq(orders.demo, demo)));
  return Number(total?.points ?? 0) + (demo ? DEMO_POINTS : 0);
}

export function memberCardQr(origin: string, code: string) {
  return new URL("/#quan-ly/" + code, origin).href;
}

export async function getOrCreateMemberCard(customerId: string) {
  const db = getDb();
  for (let attempt = 0; attempt < 3; attempt++) {
    const [existing] = await db.select({ code: memberCards.code }).from(memberCards).where(eq(memberCards.customerId, customerId));
    if (existing) return { code: existing.code, created: false };

    const parts = crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase().match(/.{4}/g);
    const code = "ANZ-" + parts!.join("-");
    const [created] = await db.insert(memberCards).values({ customerId, code }).onConflictDoNothing().returning({ code: memberCards.code });
    if (created) return { code: created.code, created: true };
  }
  return null;
}
