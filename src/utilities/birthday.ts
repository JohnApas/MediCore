/**
 * Month / day / year birthday pickers shared by account sign-up and patient registration.
 */
export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
export const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const CURRENT_YEAR = new Date().getFullYear();
export const BIRTH_YEARS = Array.from({ length: 121 }, (_, i) => CURRENT_YEAR - i);

export function toIsoDate(year: string, month: string, day: string) {
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

/** Whole years from a `YYYY-MM-DD` birthdate to today, or null when the date is missing or invalid. */
export function ageFromBirthdate(iso: string | null | undefined, today = new Date()): number | null {
  const match = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  let age = today.getFullYear() - year;
  const beforeBirthday =
    today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day);
  if (beforeBirthday) age -= 1;
  return age >= 0 ? age : null;
}

/** Returns an error for an impossible or future date, or null when the date is valid. */
export function birthdayIssue(
  year: string,
  month: string,
  day: string,
): { message: string; path: "birthDay" | "birthYear" } | null {
  const iso = toIsoDate(year, month, day);
  const parsed = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || !parsed.toISOString().startsWith(iso)) {
    return { message: "That date does not exist", path: "birthDay" };
  }
  if (iso > new Date().toISOString().slice(0, 10)) {
    return { message: "Birthday cannot be in the future", path: "birthYear" };
  }
  return null;
}
