import { env } from "cloudflare:workers";
import { z } from "zod";
import type { ChatGPTUser } from "../app/chatgpt-auth";
import { problem } from "./market-response";
import { readMemberCode, type MemberProfile } from "./member-profile";

type Account = Pick<ChatGPTUser, "userId" | "email">;

function connection() {
  const token = env.NEXDO_SELLER_TOKEN?.trim();
  const base = env.NEXDO_SELLER_URL?.trim();
  if (!token || !base || !URL.canParse(base)) return null;
  const url = new URL(base);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return null;
  return { base: url.href.replace(/\/+$/, ""), token };
}

export function sellerAvailable() {
  return !!connection();
}

const identity = z.object({
  customerId: z.string().trim().min(1).max(128),
  verifiedAccountId: z.string().min(1),
  cardCode: z.string().transform(readMemberCode).refine(Boolean),
});
const linkToken = z.string().min(1).max(2048);
export const memberLinkInput = identity.pick({ cardCode: true }).extend({ linkToken });
const lookupResult = identity.extend({
  linkToken,
  profile: z.object({
    name: z.string().trim().max(100).nullish(),
    phone: z.string().trim().max(32).nullish(),
    email: z.string().trim().max(254).nullish(),
    birthdayDay: z.number().int().min(1).max(31).nullish(),
    birthdayMonth: z.number().int().min(1).max(12).nullish(),
  }),
});

export function unverifiedCard() {
  return problem("Không xác minh được thẻ với tài khoản này. Hãy kiểm tra mã thẻ và email đăng nhập hoặc nhờ nhân viên hỗ trợ.", 403);
}

export function sellerUnavailable() {
  return problem("Chưa kết nối được với hệ thống thẻ. Vui lòng thử lại sau.", 503);
}

// Only the server talks to Seller. Never forward provider errors or other CRM fields.
async function requestSeller<T extends typeof identity | typeof lookupResult>(
  operation: "lookup" | "confirm", account: Account, cardCode: string, data: object, schema: T,
): Promise<z.output<T> | Response> {
  const config = connection();
  if (!config) return sellerUnavailable();
  try {
    const response = await fetch(config.base + "/members/" + operation, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(8000),
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + config.token },
      body: JSON.stringify({ accountId: account.userId, accountEmail: account.email, cardCode, ...data }),
    });
    if ([403, 404].includes(response.status)) return unverifiedCard();
    if ([409, 410].includes(response.status)) return problem("Thông tin thẻ đã thay đổi hoặc hết hạn. Hãy quét lại thẻ.", 409);
    if (!response.ok) return sellerUnavailable();
    const result = schema.safeParse(await response.json());
    if (!result.success) return sellerUnavailable();
    if (result.data.verifiedAccountId !== account.userId || result.data.cardCode !== cardCode) return unverifiedCard();
    return result.data as z.output<T>;
  } catch {
    return sellerUnavailable();
  }
}

export function lookupSellerMember(account: Account, cardCode: string) {
  return requestSeller("lookup", account, cardCode, {}, lookupResult);
}

export function confirmSellerMember(account: Account, cardCode: string, profile: MemberProfile,
  proof: { linkToken: string } | { customerId: string }) {
  return requestSeller("confirm", account, cardCode, { ...proof, profile }, identity);
}
