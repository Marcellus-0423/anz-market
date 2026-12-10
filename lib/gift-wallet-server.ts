import { env } from "cloudflare:workers";
import { and, desc, eq, gt, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { getDb } from "../db";
import { giftCards, giftPayments } from "../db/schema";
import { GIFT_PROGRAM_VALUES, GIFT_CODE_PATTERN, type GiftScan, type GiftWallet } from "./gift-wallet";
import { problem, reply } from "./market-response";

type Scope = { customerId: string; demo: boolean; canManage: boolean };
type Input = Record<string, unknown>;

const paymentLifetime = 5 * 60 * 1000;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const available = sql<number>`${giftCards.faceValue} - coalesce(
  (select sum(spent.amount) from ${giftPayments} as spent where spent.card_id = ${giftCards.id}), 0)`;

function denominations() {
  const amounts = (env.GIFT_CARD_DENOMINATIONS ?? "").split(",").map(Number)
    .filter((amount) => Number.isSafeInteger(amount) && amount > 0);
  return amounts.length ? [...new Set(amounts)].sort((a, b) => a - b) : GIFT_PROGRAM_VALUES;
}

function newCode(kind: "M" | "T") {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
  return "ANZ-" + kind + "-" + hex.match(/.{4}/g)!.join("-");
}

function owner(customerId: string, demo: boolean) {
  return and(eq(giftCards.customerId, customerId), eq(giftCards.demo, demo));
}

export async function getGiftWallet(customerId: string | undefined, demo: boolean): Promise<GiftWallet> {
  const rows = customerId ? await getDb().select({
    id: giftCards.id, faceValue: giftCards.faceValue, balance: available, issuedAt: giftCards.issuedAt,
  }).from(giftCards).where(and(owner(customerId, demo), isNotNull(giftCards.issuedAt)))
    .orderBy(desc(giftCards.issuedAt), giftCards.id) : [];
  return { accountId: customerId ?? null, demo, denominations: denominations(), cards: rows.map((row) => ({ ...row, issuedAt: row.issuedAt! })) };
}

async function readScan(code: string, scope: Scope): Promise<GiftScan | null> {
  const db = getDb();
  const access = scope.canManage ? eq(giftCards.demo, scope.demo) : owner(scope.customerId, scope.demo);
  const fields = { faceValue: giftCards.faceValue, balance: available };
  if (code.startsWith("ANZ-M-")) {
    const [row] = await db.select({ ...fields, issuedAt: giftCards.issuedAt }).from(giftCards)
      .where(and(access, eq(giftCards.id, code)));
    if (!row) return null;
    return { code, kind: "purchase", status: row.issuedAt === null ? "ready" : "done", faceValue: row.faceValue,
      balance: row.issuedAt === null ? 0 : row.balance, expiresAt: null, confirmedAt: row.issuedAt, receipt: null };
  }
  const [row] = await db.select({ ...fields, payment: giftPayments }).from(giftPayments)
    .innerJoin(giftCards, eq(giftCards.id, giftPayments.cardId)).where(and(access, eq(giftPayments.code, code)));
  if (!row) return null;
  const { paidAt, expiresAt, billTotal, amount, balanceAfter } = row.payment;
  return { code, kind: "payment", faceValue: row.faceValue, balance: row.balance, expiresAt, confirmedAt: paidAt,
    status: paidAt !== null ? "done" : expiresAt <= Date.now() ? "expired" : "ready",
    receipt: billTotal !== null && amount !== null && balanceAfter !== null ? { billTotal, amount, balanceAfter } : null };
}

async function preparePurchase(input: Input, scope: Scope) {
  const { faceValue, requestId } = input;
  if (typeof faceValue !== "number" || !denominations().includes(faceValue)) return problem("Hãy chọn mệnh giá đang bán.");
  if (typeof requestId !== "string" || !uuid.test(requestId)) {
    return problem("Mã yêu cầu mua thẻ không hợp lệ.");
  }
  const db = getDb();
  await db.insert(giftCards).values({ id: newCode("M"), requestId, faceValue, customerId: scope.customerId, demo: scope.demo })
    .onConflictDoNothing();
  const [card] = await db.select({ id: giftCards.id, value: giftCards.faceValue }).from(giftCards)
    .where(and(owner(scope.customerId, scope.demo), or(eq(giftCards.requestId, requestId),
      and(eq(giftCards.faceValue, faceValue), isNull(giftCards.issuedAt)))))
    .orderBy(desc(eq(giftCards.requestId, requestId))).limit(1);
  if (!card || card.value !== faceValue) return problem("Yêu cầu mua thẻ đã thay đổi. Hãy mở lại Ví.", 409);
  return reply(await readScan(card.id, scope));
}

async function preparePayment(cardId: unknown, scope: Scope) {
  if (typeof cardId !== "string") return problem("Hãy chọn thẻ quà tặng.");
  const db = getDb();
  const [card] = await db.select({ balance: available }).from(giftCards)
    .where(and(owner(scope.customerId, scope.demo), eq(giftCards.id, cardId), isNotNull(giftCards.issuedAt)));
  if (!card) return problem("Không tìm thấy thẻ trong Ví.", 404);
  if (card.balance <= 0) return problem("Thẻ này đã hết số dư.", 409);
  const now = Date.now();
  const code = newCode("T");
  const expiresAt = now + paymentLifetime;
  await db.insert(giftPayments).values({ code, cardId, expiresAt }).onConflictDoUpdate({
    target: giftPayments.cardId, targetWhere: isNull(giftPayments.paidAt),
    set: { code, expiresAt }, setWhere: lte(giftPayments.expiresAt, now),
  });
  const [open] = await db.select({ code: giftPayments.code }).from(giftPayments)
    .where(and(eq(giftPayments.cardId, cardId), isNull(giftPayments.paidAt)));
  if (!open) return problem("Thẻ vừa được sử dụng. Hãy mở lại Ví.", 409);
  const scan = await readScan(open.code, scope);
  return scan ? reply(scan) : problem("Hãy mở lại mã thanh toán.", 409);
}

export async function giftWalletAction(input: Input, scope: Scope) {
  if (input.accountId !== scope.customerId || input.demo !== scope.demo) {
    return problem("Phiên tài khoản đã thay đổi. Hãy tải lại trang.", 409);
  }
  if (input.action === "gift-buy") return preparePurchase(input, scope);
  if (input.action === "gift-pay-code") return preparePayment(input.cardId, scope);

  const { code } = input;
  if (typeof code !== "string" || !GIFT_CODE_PATTERN.test(code)) return problem("Mã thẻ quà tặng không hợp lệ.");
  if (input.action !== "gift-scan" && !scope.canManage && !scope.demo) return problem("Cần tài khoản thu ngân để xác nhận.", 403);
  const scan = await readScan(code, scope);
  if (!scan) return problem("Không tìm thấy mã. Hãy yêu cầu khách mở lại mã trong Ví.", 404);
  if (input.action === "gift-scan") return reply(scan);

  const { requestId } = input;
  if (typeof requestId !== "string" || !uuid.test(requestId)) return problem("Mã giao dịch không hợp lệ.");
  const db = getDb();
  if (input.action === "gift-issue" && scan.kind === "purchase") {
    await db.update(giftCards).set({ issuedAt: Date.now(), issuedBy: scope.customerId, issueRequest: requestId })
      .where(and(eq(giftCards.id, code), isNull(giftCards.issuedAt)));
    const [issued] = await db.select({ id: giftCards.id }).from(giftCards)
      .where(and(eq(giftCards.id, code), eq(giftCards.issueRequest, requestId), eq(giftCards.issuedBy, scope.customerId)));
    return issued ? reply(await readScan(code, scope)) : problem("Thẻ này đã được phát hành.", 409);
  }
  if (input.action !== "gift-redeem" || scan.kind !== "payment") return problem("Mã này không dùng được cho thao tác đã chọn.");
  const { billTotal } = input;
  if (typeof billTotal !== "number" || !Number.isSafeInteger(billTotal) || billTotal <= 0) return problem("Nhập tổng hóa đơn bằng số Ft nguyên dương.");
  if (scan.status === "expired") return problem("Mã đã hết hạn. Hãy yêu cầu khách lấy mã mới.", 409);
  if (!scan.receipt) {
    const amount = Math.min(billTotal, scan.balance);
    if (amount <= 0 || amount !== input.expectedAmount) return problem("Số dư vừa thay đổi. Hãy quét lại mã.", 409);
    // The committed payment itself is the debit. Check the balance and consume the code in one write.
    await db.update(giftPayments).set({ billTotal, amount, balanceAfter: scan.balance - amount, paidAt: Date.now(),
      paidBy: scope.customerId, paymentRequest: requestId })
      .where(and(eq(giftPayments.code, code), isNull(giftPayments.paidAt), gt(giftPayments.expiresAt, Date.now()),
        sql`${scan.balance} = (select ${available} from ${giftCards} where ${giftCards.id} = ${giftPayments.cardId})`));
  }
  const [paid] = await db.select({ code: giftPayments.code }).from(giftPayments).where(and(eq(giftPayments.code, code),
    eq(giftPayments.paymentRequest, requestId), eq(giftPayments.paidBy, scope.customerId), eq(giftPayments.billTotal, billTotal)));
  return paid ? reply(await readScan(code, scope)) : problem("Mã đã được dùng hoặc hết hạn. Hãy kiểm tra lại giao dịch.", 409);
}
