import { and, eq, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import type { ChatGPTUser } from "../app/chatgpt-auth";
import { getDb } from "../db";
import { memberCards, memberProfiles } from "../db/schema";
import { problem, reply } from "./market-response";
import { readMemberCode, type MemberProfile, type MemberProfileResponse } from "./member-profile";
import { confirmSellerMember, lookupSellerMember, memberLinkInput, sellerAvailable, sellerUnavailable, unverifiedCard } from "./nexdo-seller";

async function cardBelongsToAnotherAccount(code: string, accountId: string) {
  const [other] = await getDb().select({ id: memberCards.customerId }).from(memberCards)
    .where(and(eq(memberCards.code, code), ne(memberCards.customerId, accountId)));
  return !!other;
}

export async function previewMemberLink(user: ChatGPTUser, input: unknown) {
  const cardCode = readMemberCode(input);
  if (!cardCode) return problem("Mã thẻ thành viên không hợp lệ.");
  if (!sellerAvailable()) return sellerUnavailable();
  if (await cardBelongsToAnotherAccount(cardCode, user.userId)) return unverifiedCard();
  const result = await lookupSellerMember(user, cardCode);
  if (result instanceof Response) return result;
  const [linked] = await getDb().select({ id: memberProfiles.customerId }).from(memberProfiles).where(and(
    eq(memberProfiles.demo, false), isNotNull(memberProfiles.sellerCustomerId),
    or(eq(memberProfiles.sellerCustomerId, result.customerId), eq(memberProfiles.customerId, user.userId)),
  ));
  if (linked) return unverifiedCard();

  const { profile } = result;
  return reply({
    accountId: user.userId, demo: false, registered: false,
    pendingLink: { cardCode, linkToken: result.linkToken },
    profile: {
      name: profile.name || user.fullName || "", email: profile.email || user.email, phone: profile.phone ?? "",
      birthdayDay: profile.birthdayDay ?? null, birthdayMonth: profile.birthdayMonth ?? null,
    },
  } satisfies MemberProfileResponse);
}

export async function saveLinkedProfile(user: ChatGPTUser, profile: MemberProfile, pending: unknown, sellerId: string | null) {
  if (!sellerAvailable()) return sellerUnavailable();
  const db = getDb();
  const customerId = user.userId;
  let code: string;
  let proof: { linkToken: string } | { customerId: string };
  if (sellerId) {
    const [card] = await db.select().from(memberCards).where(eq(memberCards.customerId, customerId));
    if (!card || pending !== undefined) return unverifiedCard();
    code = card.code;
    proof = { customerId: sellerId };
  } else {
    const parsed = memberLinkInput.safeParse(pending);
    if (!parsed.success) return problem("Hãy quét lại thẻ thành viên.");
    code = parsed.data.cardCode;
    if (await cardBelongsToAnotherAccount(code, customerId)) return unverifiedCard();
    proof = { linkToken: parsed.data.linkToken };
  }

  // Seller must check the account-bound token again and accept identical retries.
  const confirmed = await confirmSellerMember(user, code, profile, proof);
  if (confirmed instanceof Response) return confirmed;
  const sellerCustomerId = confirmed.customerId;
  if (sellerId && sellerId !== sellerCustomerId) return unverifiedCard();
  try {
    // Only switch the displayed barcode if this exact link was saved. D1 rolls back
    // both writes on a duplicate Seller customer or a card owned by another user.
    const [[saved]] = await db.batch([
      db.insert(memberProfiles).values({ ...profile, customerId, demo: false, sellerCustomerId })
        .onConflictDoUpdate({
          target: [memberProfiles.customerId, memberProfiles.demo], set: { ...profile, sellerCustomerId },
          setWhere: or(isNull(memberProfiles.sellerCustomerId), eq(memberProfiles.sellerCustomerId, sellerCustomerId)),
        }).returning({ id: memberProfiles.customerId }),
      db.insert(memberCards).select(db.select({
        customerId: memberProfiles.customerId, code: sql<string>`${code}`.as("code"),
      }).from(memberProfiles).where(and(eq(memberProfiles.customerId, customerId),
        eq(memberProfiles.demo, false), eq(memberProfiles.sellerCustomerId, sellerCustomerId))))
        .onConflictDoUpdate({ target: memberCards.customerId, set: { code } }),
    ]);
    if (!saved) return unverifiedCard();
  } catch (error) {
    if (error instanceof Error && /unique constraint/i.test(error.message + String(error.cause))) return unverifiedCard();
    return problem("Chưa lưu được hồ sơ trên web. Vui lòng bấm lưu lại.", 503);
  }
  return reply({ profile, registered: true, linked: true, accountId: customerId, demo: false } satisfies MemberProfileResponse);
}
