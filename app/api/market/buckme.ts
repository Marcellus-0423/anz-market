import { and, desc, eq, gte, lt, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../../../db";
import { buckMeBudgets, buckMeExpenses, buckMeGoals, orders } from "../../../db/schema";
import {
  BUCKME_FIRST_MONTH, BUCKME_MAX_AMOUNT, buckMeDate, buckMeDayStart, moveBuckMeMonth, type BuckMeActivity, type BuckMeSnapshot,
} from "../../../lib/buckme";
import { problem, reply } from "./response";

const monthFormat = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const dayFormat = z.string().date();
const amount = z.number().int().positive().max(BUCKME_MAX_AMOUNT);
const name = z.string().trim().min(1).max(80);
const record = z.object({ id: z.string().uuid(), revision: z.number().int().nonnegative() });
const mutations = z.discriminatedUnion("action", [
  z.object({ action: z.literal("buckme-budget"), month: monthFormat, amount: amount.nullable() }),
  record.partial({ revision: true }).extend({ action: z.literal("buckme-save-expense"), name, amount, date: dayFormat }),
  record.extend({ action: z.literal("buckme-delete-expense") }),
  record.partial({ revision: true }).extend({
    action: z.literal("buckme-save-goal"), name, target: amount, saved: amount.or(z.literal(0)), targetDate: dayFormat.nullable(),
  }),
  record.extend({ action: z.literal("buckme-add-savings"), amount }),
  record.extend({ action: z.literal("buckme-delete-goal") }),
]);

const pageSize = 12;

export async function readBuckMe(query: URLSearchParams, customerId: string, demo: boolean) {
  const currentMonth = buckMeDate().slice(0, 7);
  const month = query.get("buckme") || currentMonth;
  if (!monthFormat.safeParse(month).success || month < BUCKME_FIRST_MONTH || month > currentMonth) return problem("Tháng không hợp lệ.");

  const before = query.get("before");
  const beforeId = query.get("before-id");
  if ((before !== null || beforeId !== null) && (!z.string().datetime().safeParse(before).success || !beforeId || beforeId.length > 40)) {
    return problem("Mốc lịch sử không hợp lệ.");
  }

  const db = getDb();
  const from = buckMeDayStart(`${month}-01`);
  const until = buckMeDayStart(`${moveBuckMeMonth(month, 1)}-01`);
  const completedOrders = and(
    eq(orders.customerId, customerId), eq(orders.demo, demo), eq(orders.status, "completed"),
    gte(orders.updatedAt, from), lt(orders.updatedAt, until),
  );
  const manualExpenses = and(
    eq(buckMeExpenses.customerId, customerId), eq(buckMeExpenses.demo, demo),
    gte(buckMeExpenses.spentAt, from), lt(buckMeExpenses.spentAt, until),
  );
  const orderAmount = sql<number>`json_extract(${orders.quote}, '$.total')`;
  const [budgets, goals, orderTotals, expenseTotals, activity] = await db.batch([
    db.select({ amount: buckMeBudgets.amount }).from(buckMeBudgets).where(and(
      eq(buckMeBudgets.customerId, customerId), eq(buckMeBudgets.demo, demo), eq(buckMeBudgets.month, month),
    )),
    db.select({
      id: buckMeGoals.id, name: buckMeGoals.name, target: buckMeGoals.target, saved: buckMeGoals.saved,
      targetDate: buckMeGoals.targetDate, revision: buckMeGoals.revision,
    }).from(buckMeGoals).where(and(eq(buckMeGoals.customerId, customerId), eq(buckMeGoals.demo, demo)))
      .orderBy(desc(buckMeGoals.createdAt), desc(buckMeGoals.id)),
    db.select({ total: sql<number>`coalesce(sum(${orderAmount}), 0)` }).from(orders).where(completedOrders),
    db.select({ total: sql<number>`coalesce(sum(${buckMeExpenses.amount}), 0)` }).from(buckMeExpenses).where(manualExpenses),
    db.select({
      id: sql<string>`id`, kind: sql<BuckMeActivity["kind"]>`kind`, name: sql<string | null>`name`,
      amount: sql<number>`amount`, spentAt: sql<string>`spent_at`, revision: sql<number | null>`revision`,
    }).from(sql`(
      select id, 'expense' as kind, name, amount, spent_at, revision from ${buckMeExpenses} where ${manualExpenses}
      union all
      select id, 'order', null, ${orderAmount}, updated_at, null from ${orders} where ${completedOrders}
    ) as activity`).where(before && beforeId ? sql`(spent_at, id) < (${before}, ${beforeId})` : undefined)
      .orderBy(sql`spent_at desc`, sql`id desc`).limit(pageSize + 1),
  ]);
  const last = activity.length > pageSize ? activity[pageSize - 1] : undefined;
  return reply({
    accountId: customerId, demo, month, budget: budgets[0]?.amount ?? null,
    orderTotal: orderTotals[0].total, expenseTotal: expenseTotals[0].total, goals,
    activity: activity.slice(0, pageSize) as BuckMeActivity[],
    nextBefore: last ? { spentAt: last.spentAt, id: last.id } : null,
  } satisfies BuckMeSnapshot);
}

export async function changeBuckMe(input: Record<string, unknown>, customerId: string, demo: boolean) {
  if (input.accountId !== customerId || input.demo !== demo) return problem("Phiên đã thay đổi. Hãy tải lại trang trước khi lưu.", 409);
  const parsed = mutations.safeParse(input);
  if (!parsed.success) return problem("Hãy kiểm tra tên, ngày và số tiền bằng Ft.");

  const data = parsed.data;
  const today = buckMeDate();
  const db = getDb();
  const scope = { customerId, demo };
  const conflict = () => problem("Dữ liệu đã thay đổi. Hãy đóng biểu mẫu, kiểm tra lại rồi thử lại.", 409);

  if (data.action === "buckme-budget") {
    if (data.month < BUCKME_FIRST_MONTH || data.month > today.slice(0, 7)) return problem("Tháng không hợp lệ.");
    if (data.amount === null) {
      await db.delete(buckMeBudgets).where(and(
        eq(buckMeBudgets.customerId, customerId), eq(buckMeBudgets.demo, demo), eq(buckMeBudgets.month, data.month),
      ));
    } else {
      await db.insert(buckMeBudgets).values({ ...scope, month: data.month, amount: data.amount }).onConflictDoUpdate({
        target: [buckMeBudgets.customerId, buckMeBudgets.demo, buckMeBudgets.month], set: { amount: data.amount },
      });
    }
    return reply({ ok: true });
  }

  const { id, revision } = data;
  if (data.action === "buckme-save-expense" || data.action === "buckme-delete-expense") {
    const expense = and(eq(buckMeExpenses.customerId, customerId), eq(buckMeExpenses.demo, demo), eq(buckMeExpenses.id, id));
    if (data.action === "buckme-delete-expense") {
      const [deleted] = await db.delete(buckMeExpenses).where(and(expense, eq(buckMeExpenses.revision, data.revision)))
        .returning({ id: buckMeExpenses.id });
      return deleted ? reply({ ok: true }) : conflict();
    }
    if (data.date < `${BUCKME_FIRST_MONTH}-01` || data.date > today) return problem("Hãy chọn ngày chi hợp lệ.");
    const values = { name: data.name, amount: data.amount, spentAt: buckMeDayStart(data.date) };
    if (revision === undefined) {
      await db.insert(buckMeExpenses).values({ ...scope, id, ...values }).onConflictDoNothing();
      return reply({ ok: true }, 201);
    }
    const [updated] = await db.update(buckMeExpenses).set({ ...values, revision: revision + 1 })
      .where(and(expense, eq(buckMeExpenses.revision, revision))).returning({ id: buckMeExpenses.id });
    return updated ? reply({ ok: true }) : conflict();
  }

  const goal = and(eq(buckMeGoals.customerId, customerId), eq(buckMeGoals.demo, demo), eq(buckMeGoals.id, id));
  if (data.action === "buckme-delete-goal") {
    const [deleted] = await db.delete(buckMeGoals).where(and(goal, eq(buckMeGoals.revision, data.revision)))
      .returning({ id: buckMeGoals.id });
    return deleted ? reply({ ok: true }) : conflict();
  }
  if (data.action === "buckme-add-savings") {
    const [updated] = await db.update(buckMeGoals).set({ saved: sql`${buckMeGoals.saved} + ${data.amount}`, revision: data.revision + 1 })
      .where(and(goal, eq(buckMeGoals.revision, data.revision), lte(buckMeGoals.saved, BUCKME_MAX_AMOUNT - data.amount)))
      .returning({ id: buckMeGoals.id });
    return updated ? reply({ ok: true }) : conflict();
  }

  const values = { name: data.name, target: data.target, saved: data.saved, targetDate: data.targetDate };
  if (revision === undefined) {
    await db.insert(buckMeGoals).values({ ...scope, id, ...values, createdAt: new Date().toISOString() }).onConflictDoNothing();
    return reply({ ok: true }, 201);
  }
  const [updated] = await db.update(buckMeGoals).set({ ...values, revision: revision + 1 })
    .where(and(goal, eq(buckMeGoals.revision, revision))).returning({ id: buckMeGoals.id });
  return updated ? reply({ ok: true }) : conflict();
}
