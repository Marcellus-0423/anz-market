export const BIRTHDAY_MONTH_LENGTHS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

export type MemberProfile = {
  name: string;
  phone: string;
  email: string;
  birthdayDay: number | null;
  birthdayMonth: number | null;
};

export type MemberProfileResponse = { profile: MemberProfile; registered: boolean; accountId: string; demo: boolean };
