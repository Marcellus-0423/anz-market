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

export type MemberProfileResponse = { profile: MemberProfile; registered: boolean; accountId: string; demo: boolean; referralPoints?: number };
