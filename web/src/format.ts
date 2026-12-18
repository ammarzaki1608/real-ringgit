import type { Lang } from "./i18n";

const MONTHS = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  ms: ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ogos", "Sep", "Okt", "Nov", "Dis"],
};

/** '2026-10-01' plus n months -> 'Oct 2027' (or 'Okt 2027'). */
export function monthLabel(isoDate: string, lang: Lang, addMonths = 0): string {
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7)) - 1 + addMonths;
  if (!Number.isFinite(year) || !Number.isFinite(month)) return "";
  return `${MONTHS[lang][((month % 12) + 12) % 12]} ${year + Math.floor(month / 12)}`;
}

/** Whole ringgit with thousands separators: 1234.5 -> 'RM1,235'. */
export function rm(value: number): string {
  return "RM" + Math.round(Math.abs(value)).toLocaleString("en-MY");
}

export function signedRm(value: number): string {
  return (value < 0 ? "−" : "+") + rm(value);
}

export function pct(value: number, digits = 1): string {
  return `${value < 0 ? "−" : "+"}${Math.abs(value).toFixed(digits)}%`;
}
