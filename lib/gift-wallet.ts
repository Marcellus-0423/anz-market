export const GIFT_PROGRAM_VALUES = [3000, 5000, 10000, 20000];
export const GIFT_CODE_PATTERN = /^ANZ-[MT]-(?:[A-F0-9]{4}-){4}[A-F0-9]{4}$/;

export type GiftCard = {
  id: string;
  faceValue: number;
  balance: number;
  issuedAt: number;
};

export type GiftWallet = {
  accountId: string | null;
  demo: boolean;
  denominations: number[];
  cards: GiftCard[];
};

export type GiftScan = {
  code: string;
  kind: "purchase" | "payment";
  status: "ready" | "done" | "expired";
  faceValue: number;
  balance: number;
  expiresAt: number | null;
  confirmedAt: number | null;
  receipt: { billTotal: number; amount: number; balanceAfter: number } | null;
};

export function readGiftCode(input: string) {
  const raw = input.trim();
  const code = (raw.includes("#quay-the/") ? raw.split("#quay-the/").at(-1) ?? "" : raw).toUpperCase();
  return GIFT_CODE_PATTERN.test(code) ? code : "";
}
