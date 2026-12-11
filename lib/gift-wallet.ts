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
  demo: false;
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

// Code 128 C packs two digits per symbol. The first digit keeps the code kind
// and the other 25 hold the entire 80-bit token, including leading zeroes.
export function giftBarcodeDigits(code: string) {
  if (!GIFT_CODE_PATTERN.test(code)) return "";
  const [, kind, ...groups] = code.split("-");
  const number = BigInt("0x" + groups.join("")).toString(10).padStart(25, "0");
  return (kind === "T" ? "2" : "1") + number;
}

export function readGiftCode(input: string) {
  const raw = input.trim();
  const code = (raw.includes("#quay-the/") ? raw.split("#quay-the/").at(-1) ?? "" : raw).toUpperCase();
  const digits = code.replace(/\s/g, "");
  if (/^[12]\d{25}$/.test(digits)) {
    const hex = BigInt(digits.slice(1)).toString(16).toUpperCase().padStart(20, "0");
    if (hex.length !== 20) return "";
    return "ANZ-" + (digits[0] === "2" ? "T" : "M") + "-" + hex.match(/.{4}/g)!.join("-");
  }
  return GIFT_CODE_PATTERN.test(code) ? code : "";
}
