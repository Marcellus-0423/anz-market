import { isNull } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { Delivery, OrderContact, OrderStatus, Quote } from "../lib/market";

export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  customerId: text("customer_id").notNull(),
  requestId: text("request_id").notNull(),
  demo: integer("demo", { mode: "boolean" }).notNull(),
  status: text("status").$type<OrderStatus>().notNull(),
  delivery: text("delivery").$type<Delivery>().notNull(),
  contact: text("contact", { mode: "json" }).$type<OrderContact>().notNull(),
  quote: text("quote", { mode: "json" }).$type<Quote>().notNull(),
  pointsEarned: integer("points_earned").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => [
  uniqueIndex("order_request").on(table.customerId, table.demo, table.requestId),
  index("orders_by_customer").on(table.customerId, table.demo, table.createdAt),
  index("orders_by_mode").on(table.demo, table.createdAt),
]);

export const offerActivity = sqliteTable("offer_activity", {
  customerId: text("customer_id").notNull(),
  demo: integer("demo", { mode: "boolean" }).notNull(),
  code: text("code").notNull(),
  kind: text("kind").$type<"saved" | "read" | "activated">().notNull(),
}, (table) => [primaryKey({ columns: [table.customerId, table.demo, table.code, table.kind] })]);

export const memberCards = sqliteTable("member_cards", {
  customerId: text("customer_id").primaryKey(),
  code: text("code").notNull(),
}, (table) => [uniqueIndex("member_card_code").on(table.code)]);

export const giftCards = sqliteTable("gift_cards", {
  id: text("id").primaryKey(),
  customerId: text("customer_id").notNull(),
  demo: integer("demo", { mode: "boolean" }).notNull(),
  requestId: text("request_id").notNull(),
  faceValue: integer("face_value").notNull(),
  issuedAt: integer("issued_at"),
  issuedBy: text("issued_by"),
  issueRequest: text("issue_request"),
}, (table) => [
  uniqueIndex("gift_purchase_request").on(table.customerId, table.demo, table.requestId),
  uniqueIndex("gift_pending_purchase").on(table.customerId, table.demo, table.faceValue).where(isNull(table.issuedAt)),
  index("gift_cards_by_owner").on(table.customerId, table.demo, table.issuedAt),
]);

export const giftPayments = sqliteTable("gift_card_payments", {
  code: text("code").primaryKey(),
  cardId: text("card_id").notNull().references(() => giftCards.id),
  expiresAt: integer("expires_at").notNull(),
  paidAt: integer("paid_at"),
  paidBy: text("paid_by"),
  paymentRequest: text("payment_request"),
  billTotal: integer("bill_total"),
  amount: integer("amount"),
  balanceAfter: integer("balance_after"),
}, (table) => [
  index("gift_payments_by_card").on(table.cardId),
  uniqueIndex("gift_open_payment").on(table.cardId).where(isNull(table.paidAt)),
]);

export const memberProfiles = sqliteTable("member_profiles", {
  customerId: text("customer_id").notNull(),
  demo: integer("demo", { mode: "boolean" }).notNull(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  birthdayDay: integer("birthday_day"),
  birthdayMonth: integer("birthday_month"),
  sellerCustomerId: text("seller_customer_id"),
}, (table) => [
  primaryKey({ columns: [table.customerId, table.demo] }),
  uniqueIndex("member_seller_customer").on(table.sellerCustomerId, table.demo),
]);

export const referralCodes = sqliteTable("referral_codes", {
  customerId: text("customer_id").notNull(),
  demo: integer("demo", { mode: "boolean" }).notNull(),
  code: text("code").notNull(),
}, (table) => [
  primaryKey({ columns: [table.customerId, table.demo] }),
  uniqueIndex("referral_code_unique").on(table.code),
]);

export const referralCredits = sqliteTable("referral_credits", {
  id: integer("id").primaryKey(),
  inviteeId: text("invitee_id").notNull(),
  referrerId: text("referrer_id").notNull(),
  demo: integer("demo", { mode: "boolean" }).notNull(),
  points: integer("points").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => [
  uniqueIndex("referral_once_per_member").on(table.inviteeId, table.demo),
  index("referrals_by_referrer").on(table.referrerId, table.demo, table.createdAt),
]);

export const buckMeBudgets = sqliteTable("buckme_budgets", {
  customerId: text("customer_id").notNull(),
  demo: integer("demo", { mode: "boolean" }).notNull(),
  month: text("month").notNull(),
  amount: integer("amount").notNull(),
}, (table) => [primaryKey({ columns: [table.customerId, table.demo, table.month] })]);

export const buckMeExpenses = sqliteTable("buckme_expenses", {
  customerId: text("customer_id").notNull(),
  demo: integer("demo", { mode: "boolean" }).notNull(),
  id: text("id").notNull(),
  name: text("name").notNull(),
  amount: integer("amount").notNull(),
  spentAt: text("spent_at").notNull(),
  revision: integer("revision").notNull().default(0),
}, (table) => [
  primaryKey({ columns: [table.customerId, table.demo, table.id] }),
  index("buckme_expenses_by_date").on(table.customerId, table.demo, table.spentAt, table.id),
]);

export const buckMeGoals = sqliteTable("buckme_goals", {
  customerId: text("customer_id").notNull(),
  demo: integer("demo", { mode: "boolean" }).notNull(),
  id: text("id").notNull(),
  name: text("name").notNull(),
  target: integer("target").notNull(),
  saved: integer("saved").notNull(),
  targetDate: text("target_date"),
  revision: integer("revision").notNull().default(0),
  createdAt: text("created_at").notNull(),
}, (table) => [primaryKey({ columns: [table.customerId, table.demo, table.id] })]);

export const pushDevices = sqliteTable("push_devices", {
  endpoint: text("endpoint").primaryKey(),
  customerId: text("customer_id").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  orders: integer("order_updates", { mode: "boolean" }).notNull(),
  offers: integer("offers", { mode: "boolean" }).notNull(),
  createdAt: integer("created_at").notNull(),
  lastTestAt: integer("last_test_at").notNull().default(0),
}, (table) => [
  index("push_devices_customer").on(table.customerId, table.orders),
  index("push_devices_offers").on(table.offers, table.endpoint),
]);

export const pushCampaigns = sqliteTable("push_campaigns", {
  code: text("code").primaryKey(),
  createdAt: integer("created_at").notNull(),
  cursor: text("cursor").notNull().default(""),
  delivered: integer("delivered").notNull().default(0),
  failed: integer("failed").notNull().default(0),
  done: integer("done", { mode: "boolean" }).notNull().default(false),
  busyUntil: integer("busy_until").notNull().default(0),
});
