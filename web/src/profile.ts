// The Spending profile, kept in the page's web address (the Saved link).
//
// A port of app/streamlit/user_profile.py with the same short keys, so links
// saved from the old Streamlit app open the same profile here:
//   s = State   inc = monthly income (RM)   pr = pay rise (%), optional
//   h = Horizon  sp = spending as "01:900,04:700" (Category:RM)
// profile.test.ts checks both against golden.json.

import { DEFAULT_STATE, DIVISIONS, HORIZONS, STATES } from "./data";
import { HES_2024_MONTHLY_RM, HES_2024_TOTAL_RM } from "./hes2024";
import { pyRound } from "./budget";

export interface Profile {
  state: string;
  income: number;
  pay_rise: number | null;
  horizon: number;
  spending: Record<string, number>;
}

// Example starting amounts, not survey data: the household replaces them.
const EXAMPLE_SPENDING: Record<string, number> = {
  "01": 900, "04": 700, "07": 400, "11": 300, "10": 150, "06": 150, "03": 150, "09": 150,
};
export const MAX_INCOME = 50_000;
export const MAX_CATEGORY = 10_000;

/** The average household's monthly spending per Category in a State (HES 2024). */
export function typicalSpending(state: string): Record<string, number> {
  const row = HES_2024_MONTHLY_RM[state] ?? HES_2024_MONTHLY_RM["Malaysia"];
  return Object.fromEntries(DIVISIONS.map((d) => [d, Math.trunc(row[d] ?? 0)]));
}

export function typicalTotal(state: string): number {
  return Math.trunc(HES_2024_TOTAL_RM[state] ?? HES_2024_TOTAL_RM["Malaysia"]);
}

export function defaultProfile(state = DEFAULT_STATE): Profile {
  return {
    state,
    income: 4500,
    pay_rise: null,
    horizon: 12,
    spending: Object.fromEntries(DIVISIONS.map((d) => [d, EXAMPLE_SPENDING[d] ?? 0])),
  };
}

// Python's float(): a plain decimal number, nothing else. Throws like Python does.
function pyFloat(value: unknown): number {
  const s = String(value).trim();
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) throw new Error(`not a number: ${s}`);
  return Number(s);
}

function pyInt(value: unknown): number {
  const s = String(value).trim();
  if (!/^[+-]?\d+$/.test(s)) throw new Error(`not an integer: ${s}`);
  return Number(s);
}

function clampInt(value: unknown, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, pyRound(pyFloat(value))));
}

// Python's f"{x:g}" for the pay rise: at most 6 significant digits, no trailing zeros.
function formatG(x: number): string {
  return String(Number(x.toPrecision(6)));
}

/** Profile -> web-address parameters. Categories at zero are left out. */
export function encodeProfile(p: Profile): Record<string, string> {
  const out: Record<string, string> = {
    s: p.state,
    inc: String(Math.trunc(p.income)),
    h: String(Math.trunc(p.horizon)),
    sp: DIVISIONS.filter((d) => (p.spending[d] ?? 0) > 0).map((d) => `${d}:${Math.trunc(p.spending[d])}`).join(","),
  };
  if (p.pay_rise !== null && p.pay_rise !== undefined) out.pr = formatG(p.pay_rise);
  return out;
}

/**
 * Web-address parameters -> [profile, cameFromLink]. Anything missing or
 * invalid falls back to the default, so a hand-edited link never breaks the
 * page. cameFromLink is true only if the link carried spending (`sp`).
 */
export function decodeProfile(params: Record<string, string>, defaultState = DEFAULT_STATE): [Profile, boolean] {
  const p = defaultProfile(defaultState);
  if (!params || !("sp" in params)) return [p, false];

  if (STATES.includes(params.s)) p.state = params.s;
  try { p.income = clampInt(params.inc ?? p.income, 0, MAX_INCOME); } catch { /* keep default */ }
  try {
    if (params.pr !== undefined && params.pr !== "") p.pay_rise = Math.max(-50, Math.min(100, pyFloat(params.pr)));
  } catch { /* keep default */ }
  try {
    const h = pyInt(params.h ?? p.horizon);
    if ((HORIZONS as readonly number[]).includes(h)) p.horizon = h;
  } catch { /* keep default */ }

  const spending: Record<string, number> = Object.fromEntries(DIVISIONS.map((d) => [d, 0]));
  for (const item of String(params.sp ?? "").split(",")) {
    const i = item.indexOf(":");
    const div = i === -1 ? item : item.slice(0, i);
    const amount = i === -1 ? "" : item.slice(i + 1);
    if (div in spending) {
      try { spending[div] = clampInt(amount, 0, MAX_CATEGORY); } catch { /* skip */ }
    }
  }
  p.spending = spending;
  return [p, true];
}

/** Read and write the profile in the current page's web address. */
export function profileFromLocation(search: string): [Profile, boolean] {
  return decodeProfile(Object.fromEntries(new URLSearchParams(search)));
}

export function profileToSearch(p: Profile): string {
  return "?" + new URLSearchParams(encodeProfile(p)).toString();
}

export type ProfileSource = "link" | "phone" | "example";

/**
 * The profile a visit starts from: the link's, else the one last kept on this
 * phone (`stored` is a saved query string), else the example household.
 */
export function startingProfile(search: string, stored: string | null): [Profile, ProfileSource] {
  const [fromLink, inLink] = profileFromLocation(search);
  if (inLink) return [fromLink, "link"];
  if (stored) {
    const [kept, ok] = profileFromLocation(stored);
    if (ok) return [kept, "phone"];
  }
  return [defaultProfile(), "example"];
}
