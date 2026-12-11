import { and, eq } from "drizzle-orm";
import { getDb } from "../db";
import { referralCodes, referralCredits } from "../db/schema";

export function creditsFor(customerId: string, demo: boolean) {
  return and(eq(referralCredits.referrerId, customerId), eq(referralCredits.demo, demo));
}

export async function getReferralCode(customerId: string, demo: boolean) {
  const db = getDb();
  const owner = and(eq(referralCodes.customerId, customerId), eq(referralCodes.demo, demo));
  const fields = { code: referralCodes.code };
  for (let attempt = 0; attempt < 4; attempt++) {
    const [existing] = await db.select(fields).from(referralCodes).where(owner);
    if (existing) return existing.code;

    const code = "ANZ-" + crypto.randomUUID().slice(0, 8).toUpperCase();
    const [created] = await db.insert(referralCodes).values({ customerId, demo, code })
      .onConflictDoNothing().returning(fields);
    if (created) return created.code;
  }
  throw new Error("Chưa tạo được mã giới thiệu. Hãy thử lại.");
}
