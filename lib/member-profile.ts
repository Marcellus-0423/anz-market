export const BIRTHDAY_MONTH_LENGTHS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

export function validPhone(phone: string) {
  const digits = phone.replace(/\D/g, "").length;
  return /^[+0-9(). -]+$/.test(phone) && digits >= 7 && digits <= 15;
}

export type MemberProfile = {
  name: string;
  phone: string;
  email: string;
  birthdayDay: number | null;
  birthdayMonth: number | null;
};

// Keep leading zeroes on printed cards. Accept the QR format used by ANZ Wallet
// as well as a raw barcode, but never follow a link read from the camera.
export function readMemberCode(input: unknown) {
  if (typeof input !== "string" || input.length > 256) return "";
  const code = input.trim().replace(/^https?:\/\/[^/?#\s]+\/#quan-ly\//i, "")
    .replace(/[ \t]/g, "").toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{2,30}[A-Z0-9]$/.test(code)) return "";
  if (/^ANZ-(?:[MT]-|[A-F0-9]{8}$)/.test(code) || /^[12]\d{25}$/.test(code)) return "";
  return code;
}

export type MemberLink = { cardCode: string; linkToken: string };
export type MemberProfileResponse = {
  profile: MemberProfile;
  registered: boolean;
  accountId: string;
  demo: false;
  referralPoints?: number;
  linked?: boolean;
  pendingLink?: MemberLink;
};
