import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { Contact, Delivery, OrderStatus, Quote } from "../lib/market";

export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  customerId: text("customer_id").notNull(),
  requestId: text("request_id").notNull(),
  demo: integer("demo", { mode: "boolean" }).notNull(),
  status: text("status").$type<OrderStatus>().notNull(),
  delivery: text("delivery").$type<Delivery>().notNull(),
  contact: text("contact", { mode: "json" }).$type<Contact>().notNull(),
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
  kind: text("kind").$type<"saved" | "read">().notNull(),
}, (table) => [primaryKey({ columns: [table.customerId, table.demo, table.code, table.kind] })]);
