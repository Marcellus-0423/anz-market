import { and, eq, ne, sql } from "drizzle-orm";
import { getDb } from "../db";
import { memberCards, orders, referralCredits } from "../db/schema";
import { DEMO_POINTS } from "./market";
import { creditsFor } from "./member-referrals";

export function pointsBalanceQuery(customerId: string, demo: boolean) {
  const db = getDb();
  const referralPoints = db.select({ total: sql<number>`coalesce(sum(${referralCredits.points}), 0)` })
    .from(referralCredits).where(creditsFor(customerId, demo));
  const net = sql`${orders.pointsEarned} - coalesce(json_extract(${orders.quote}, '$.pointsRedeemed'), 0)`;
  return db.select({ points: sql<number>`${demo ? DEMO_POINTS : 0} + ${referralPoints} + coalesce(sum(${net}), 0)` })
    .from(orders).where(and(eq(orders.customerId, customerId), eq(orders.demo, demo), ne(orders.status, "cancelled")));
}

export async function pointsBalance(customerId: string, demo: boolean) {
  const [balance] = await pointsBalanceQuery(customerId, demo);
  return balance.points;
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
