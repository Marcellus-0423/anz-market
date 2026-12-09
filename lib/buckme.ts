export const BUCKME_FIRST_MONTH = "2000-01";
export const BUCKME_MAX_AMOUNT = 999_999_999;

const timeZone = "Europe/Budapest";
const calendar = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
const zoneOffset = new Intl.DateTimeFormat("en", { timeZone, timeZoneName: "longOffset" });

export function buckMeDate(date = new Date()) {
  const parts = calendar.formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

export function buckMeDayStart(day: string) {
  const utc = new Date(`${day}T00:00:00Z`);
  const offset = zoneOffset.formatToParts(utc).find((part) => part.type === "timeZoneName")?.value.slice(3);
  return new Date(`${day}T00:00:00${offset || "Z"}`).toISOString();
}

export function moveBuckMeMonth(month: string, delta: number) {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + delta);
  return date.toISOString().slice(0, 7);
}

export type BuckMeGoal = {
  id: string;
  name: string;
  target: number;
  saved: number;
  targetDate: string | null;
  revision: number;
};

type BuckMeActivityBase = { id: string; amount: number; spentAt: string };

export type BuckMeExpense = BuckMeActivityBase & { kind: "expense"; name: string; revision: number };
export type BuckMeActivity = BuckMeExpense | (BuckMeActivityBase & { kind: "order"; name: null; revision: null });

export type BuckMeSnapshot = {
  accountId: string;
  demo: boolean;
  month: string;
  budget: number | null;
  orderTotal: number;
  expenseTotal: number;
  goals: BuckMeGoal[];
  activity: BuckMeActivity[];
  nextBefore: { spentAt: string; id: string } | null;
};
