// Run with node --test scripts/test-member-link.mjs after npm run build.
// The production Worker talks only to an in-process Seller and a temporary D1.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { Miniflare, Response } from "miniflare";

const cardCode = "0001234567890";
const customerId = "nx-123";
const profile = { name: "An Nguyen", phone: "+36 30 000 0001", email: "an@example.test", birthdayDay: 14, birthdayMonth: 7 };
const lookup = { action: "lookup-profile", cardCode };
const save = { action: "save-profile", profile };

async function setup(connected) {
  const root = "dist/server";
  const modules = ["index.js", ...readdirSync(root, { recursive: true }).filter(path => path.endsWith(".js") && path !== "index.js")];
  const calls = [];
  const mf = new Miniflare({
    host: "127.0.0.1", compatibilityDate: "2026-05-15", compatibilityFlags: ["nodejs_compat"],
    modulesRoot: root, modules: modules.map(file => ({ path: join(root, file), type: "ESModule" })),
    d1Databases: ["DB"],
    bindings: connected ? {
      NEXDO_SELLER_URL: "https://seller.example.test/anz/", NEXDO_SELLER_TOKEN: "local-fixture",
      STORE_MANAGER_EMAILS: "manager@example.test",
    } : {},
    outboundService: async request => {
      const body = await request.json();
      calls.push(body);
      if (request.headers.get("authorization") !== "Bearer local-fixture" || request.method !== "POST") return new Response(null, { status: 401 });
      const { accountId, cardCode: code } = body;
      const identity = { verifiedAccountId: accountId, cardCode: code, customerId };
      if (request.url === "https://seller.example.test/anz/members/lookup") {
        if (code === "0000") return Response.json({ profile }, { status: 404 });
        if (code === "1111") identity.verifiedAccountId = "someone-else";
        if (code === "2222") identity.cardCode = "wrong-card";
        if (code === "3333") return Response.json({ profile, cardCode });
        return Response.json({ ...identity, profile: { ...profile, internalNote: "private" }, linkToken: "test-" + accountId });
      }
      if (request.url !== "https://seller.example.test/anz/members/confirm") return new Response(null, { status: 404 });
      if (body.linkToken !== "test-" + accountId && body.customerId !== customerId) return new Response(null, { status: 410 });
      return Response.json(identity);
    },
  });
  const db = await mf.getD1Database("DB");
  for (const file of readdirSync("drizzle").filter(f => f.endsWith(".sql")).sort()) {
    const sql = readFileSync(join("drizzle", file), "utf8").split("--> statement-breakpoint").map(s => s.trim()).filter(Boolean);
    await db.batch(sql.map(statement => db.prepare(statement)));
  }
  async function api(accountId, data, status = 200) {
    const headers = { "content-type": "application/json" };
    if (accountId) {
      headers["oai-authenticated-user-id"] = accountId;
      headers["oai-authenticated-user-email"] = accountId + "@example.test";
    }
    const post = data && typeof data === "object";
    const response = await mf.dispatchFetch("https://market.example.test/api/market" + (post ? "" : data || ""), {
      method: post ? "POST" : "GET", headers, body: post ? JSON.stringify({ accountId, ...data }) : undefined,
    });
    const text = await response.text();
    assert.equal(response.status, status, text.slice(0, 400));
    assert.match(response.headers.get("cache-control"), /no-store/);
    const result = JSON.parse(text);
    if (status >= 400) assert.deepEqual(Object.keys(result), ["message"]);
    return result;
  }
  return { mf, api, calls, db };
}

test("unconfigured store allows regular signup and sends no card requests", async t => {
  const { mf, api, calls } = await setup(false);
  t.after(() => mf.dispose());
  assert.equal((await api(null)).memberSyncAvailable, false);
  await api("an", lookup, 503);
  await api("an", { ...save, pendingLink: { cardCode, linkToken: "unused" } }, 503);
  assert.equal((await api("an", "?profile")).registered, false);
  const { member } = await api("friend");
  await api("an", { ...save, profile: { ...profile, referralCode: member.referralCode } });
  assert.equal((await api("friend")).points, 20);
  assert.deepEqual((await api("an", "?profile")).profile, profile);
  assert.equal(calls.length, 0);
});

test("card lookup never exposes a mismatched account, card or provider error", async t => {
  const { mf, api, calls } = await setup(true);
  t.after(() => mf.dispose());
  await api(null, lookup, 401);
  await api("an", { ...lookup, accountId: "other" }, 409);
  for (const value of ["", "ANZ-1111ABCD", "10000000000000000000000000", "https://example.test/"]) {
    await api("an", { ...lookup, cardCode: value }, 400);
  }
  assert.equal(calls.length, 0);
  for (const value of ["0000", "1111", "2222"]) await api("an", { ...lookup, cardCode: value }, 403);
  await api("an", { ...lookup, cardCode: "3333" }, 503);
  assert.equal((await api("an", "?profile")).registered, false);
});

test("review, correction, confirmation, account refresh and staff lookup", async t => {
  const { mf, api, calls, db } = await setup(true);
  t.after(() => mf.dispose());
  const oldCard = await api("an", { action: "member-card" }, 201);
  const preview = await api("an", { ...lookup, cardCode: "0001 2345 67890" });
  assert.deepEqual(preview.profile, profile);
  assert.equal(preview.customerId, undefined);
  assert.equal(calls[0].accountEmail, "an@example.test");
  assert.equal((await api("an", "?profile")).registered, false);
  const corrected = { ...profile, name: "Nguyen An", birthdayDay: 29, birthdayMonth: 2 };
  const submit = { action: "save-profile", profile: corrected, pendingLink: preview.pendingLink };
  await api("other", submit, 409);
  await api("an", { ...submit, profile: { ...corrected, birthdayDay: 30 } }, 400);
  await api("an", { ...submit, profile: { ...corrected, referralCode: "ANZ-1111ABCD" } }, 409);
  assert.equal((await api("an", { action: "member-card" })).code, oldCard.code);
  assert.equal((await api("an", submit)).linked, true);
  assert.deepEqual(calls.at(-1).profile, corrected);
  const beforeRetry = calls.length;
  assert.equal((await api("an", submit)).linked, true);
  assert.equal(calls.length, beforeRetry);
  assert.equal((await api("an")).member.name, corrected.name);
  assert.deepEqual((await api("an", "?profile")).profile, corrected);
  assert.equal((await api("an", { action: "member-card" })).code, cardCode);
  assert.equal((await api("manager", "?member-code=" + cardCode)).code, cardCode);
  await api("other", lookup, 403);
  await api("an", save, 409);
  await api("an", { ...save, linked: true });
  assert.equal(calls.at(-1).customerId, customerId);
  assert.deepEqual((await api("an", "?profile")).profile, profile);
  const count = await db.prepare("select count(*) as n from member_profiles").first("n");
  assert.equal(count, 1);
});

test("a second account cannot claim the same Seller profile on a different barcode", async t => {
  const { mf, api } = await setup(true);
  t.after(() => mf.dispose());
  const first = await api("an", lookup);
  const second = await api("other", { ...lookup, cardCode: "5555" });
  await api("an", { ...save, pendingLink: first.pendingLink });
  await api("other", { ...save, pendingLink: second.pendingLink }, 403);
  assert.equal((await api("other", "?profile")).registered, false);
  await api("other", { ...lookup, cardCode: "5555" }, 403);
});
