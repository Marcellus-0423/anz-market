import { env } from "cloudflare:workers";
import { and, eq } from "drizzle-orm";
import { getChatGPTUser, chatGPTSignInPath } from "../../../chatgpt-auth";
import { getDb } from "../../../../db";
import { memberProfiles } from "../../../../db/schema";
import { getOrCreateMemberCard, pointsBalance } from "../../../../lib/member-card";
import { storeSettings } from "../../../../lib/store-settings";
import { walletIssuer } from "../../../../lib/wallet/issuer";

export const dynamic = "force-dynamic";
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

function unavailable() {
  return new Response(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Thẻ thành viên ANZ MARKET</title><main><h1>Chưa thể thêm thẻ vào Ví Apple</h1><p>Bạn vẫn có thể mở mã QR trên ANZ MARKET để quét tại quầy.</p><a href="/#tich-diem">Về thẻ điểm ANZ</a></main></html>`, {
    status: 503, headers: { ...privateHeaders, "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function GET(request: Request) {
  const user = await getChatGPTUser();
  if (!user) {
    return new Response(null, { status: 303, headers: { ...privateHeaders, Location: chatGPTSignInPath("/api/wallet/member") } });
  }
  const issuer = walletIssuer(env);
  if (!issuer) return unavailable();
  const { demo } = storeSettings(user.email);
  try {
    const [card, points, [profile], { createMemberPass }] = await Promise.all([
      getOrCreateMemberCard(user.userId),
      pointsBalance(user.userId, demo),
      getDb().select({ name: memberProfiles.name }).from(memberProfiles)
        .where(and(eq(memberProfiles.customerId, user.userId), eq(memberProfiles.demo, demo))),
      import("../../../../lib/wallet/member-pass"),
    ]);
    if (!card) return unavailable();
    const pass = createMemberPass(issuer, {
      code: card.code, origin: new URL(request.url).origin, name: profile?.name || user.fullName || "Thành viên ANZ", points, demo,
    });
    return new Response(new Uint8Array(pass), { headers: {
      ...privateHeaders, "Content-Type": "application/vnd.apple.pkpass", "Content-Disposition": 'inline; filename="ANZ-MARKET.pkpass"',
    } });
  } catch {
    console.warn("Could not issue ANZ MARKET membership pass.");
    return unavailable();
  }
}
