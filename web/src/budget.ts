// The household's answer, worked out in the browser.
//
// A line-for-line port of app/streamlit/budget.py, the reference
// implementation. Both must give the same numbers: budget.test.ts checks this
// against golden.json, which web/scripts/make_golden.py makes from the Python.
// Field names stay snake_case so the two can be compared directly.

import { DIVISIONS } from "./data";

/** One row of the public forecast file: one month ahead for one State and Category. */
export interface ForecastRow {
  state: string;
  division: string;
  h: number;
  base_date: string;
  base_index: number;
  past_12m_change_pct: number | null;
  target_date: string;
  predicted_index: number;
  lower_bound: number;
  upper_bound: number;
}

/** One Category's forecast, shaped like the API's /forecasts result. */
export interface CategoryResult {
  forecast: ForecastRow[];
  past_12m_change_pct: number | null;
  latest_real_date: string | null;
}

export interface CategoryForecast {
  category_name: string;
  current_rm: number;
  projected_final_rm: number;
  change_rm: number;
  change_pct: number;
  projected_amounts: number[];
  past_12m_change_pct: number | null;
}

export interface Pressure {
  div: string;
  name: string;
  change_rm: number;
  change_pct: number;
  current_rm: number;
  share_pct: number;
}

export interface Household {
  pressure: Pressure[];
  cumulative_extra_rm: number;
  category_forecasts: Record<string, CategoryForecast>;
  total_current: number;
  total_projected_final: number;
  felt_inflation_pct: number;
  personal_past_12m_pct: number | null;
  total_projected_low: number;
  total_projected_high: number;
  biggest_leak: { name: string; change_pct: number };
  biggest_saving: { name: string; change_pct: number };
  current_surplus: number;
  projected_surplus: number;
  horizon_months: number;
  latest_real_date: string | null;
}

/**
 * Python's round(x, ndigits): rounds the exact binary value, and an exact
 * tie goes to the even digit. JavaScript's toFixed and Math.round differ on
 * ties, which would make a few answers 1 sen off the reference.
 */
export function pyRound(x: number, ndigits = 0): number {
  if (!Number.isFinite(x)) return x;
  const [intPart, frac = ""] = Math.abs(x).toFixed(100).split(".");
  const kept = frac.slice(0, ndigits);
  const rest = frac.slice(ndigits).replace(/0+$/, "");
  let n = BigInt(intPart + kept);
  if (rest.length > 0) {
    const first = Number(rest[0]);
    const tie = first === 5 && rest.length === 1;
    if (first > 5 || (first === 5 && !tie) || (tie && n % 2n === 1n)) n += 1n;
  }
  const value = Number(`${n}e-${ndigits}`);
  return x < 0 ? -value : value;
}

/** Group the public file's rows into one result per Category for a State, first `horizon` months. */
export function resultsFromRows(rows: ForecastRow[], state: string, horizon: number): Record<string, CategoryResult> {
  const byDiv = new Map<string, ForecastRow[]>();
  for (const r of rows) {
    if (r.state !== state) continue;
    if (!byDiv.has(r.division)) byDiv.set(r.division, []);
    byDiv.get(r.division)!.push(r);
  }
  const out: Record<string, CategoryResult> = {};
  for (const [div, rs] of byDiv) {
    const months = [...rs].sort((a, b) => a.h - b.h).slice(0, horizon);
    out[div] = {
      forecast: months,
      past_12m_change_pct: months[0].past_12m_change_pct,
      latest_real_date: months[0].base_date,
    };
  }
  return out;
}

// Categories in DOSM order. JavaScript puts keys like "10" before "01" in an
// object, so order always comes from this list, never from Object.keys.
function inOrder<T>(byDiv: Record<string, T>): [string, T][] {
  return DIVISIONS.filter((d) => d in byDiv).map((d) => [d, byDiv[d]]);
}

function sum(xs: number[]): number {
  let total = 0;
  for (const x of xs) total += x;
  return total;
}

/** Categories by the extra RM a month they add, with each one's share of the increase. */
export function rankPressure(forecasts: Record<string, CategoryForecast>): Pressure[] {
  const rows = inOrder(forecasts).map(([div, c]) => ({
    div, name: c.category_name, change_rm: c.change_rm, change_pct: c.change_pct, current_rm: c.current_rm,
    share_pct: 0,
  }));
  rows.sort((a, b) => b.change_rm - a.change_rm);
  const totalUp = sum(rows.filter((r) => r.change_rm > 0).map((r) => r.change_rm));
  for (const r of rows) {
    r.share_pct = totalUp > 0 && r.change_rm > 0 ? pyRound((r.change_rm / totalUp) * 100, 1) : 0;
  }
  return rows;
}

/** Total extra: the Monthly increase of every month in the Horizon, added together. */
export function cumulativeExtra(forecasts: Record<string, CategoryForecast>, totalCurrent: number): number {
  const cats = inOrder(forecasts).map(([, c]) => c);
  const months = Math.min(...cats.map((c) => c.projected_amounts.length));
  const perMonth: number[] = [];
  for (let m = 0; m < months; m++) perMonth.push(sum(cats.map((c) => c.projected_amounts[m])) - totalCurrent);
  return sum(perMonth);
}

export function salaryCheck(
  personalPast12mPct: number | null, payRisePct: number | null, monthlySalary: number,
  totalCurrent: number, totalProjectedFinal: number,
): { real_change_pts: number | null; needed_raise_rm: number | null; needed_raise_pct: number | null } {
  const out = { real_change_pts: null as number | null, needed_raise_rm: null as number | null, needed_raise_pct: null as number | null };
  if (payRisePct !== null && personalPast12mPct !== null) out.real_change_pts = pyRound(payRisePct - personalPast12mPct, 2);
  const extra = totalProjectedFinal - totalCurrent;
  out.needed_raise_rm = pyRound(Math.max(extra, 0), 2);
  if (monthlySalary > 0) out.needed_raise_pct = pyRound((Math.max(extra, 0) / monthlySalary) * 100, 2);
  return out;
}

/** What spending less in some Categories saves, if prices still follow the Forecast. */
export function whatIfSavings(forecasts: Record<string, CategoryForecast>, cutsPct: Record<string, number>) {
  let monthly = 0;
  let total = 0;
  for (const [div, cut] of inOrder(cutsPct)) {
    const c = forecasts[div];
    if (!c || cut <= 0) continue;
    const share = cut / 100;
    monthly += c.projected_amounts[c.projected_amounts.length - 1] * share;
    total += sum(c.projected_amounts) * share;
  }
  return { monthly_rm: pyRound(monthly, 2), horizon_rm: pyRound(total, 2) };
}

/** The Household's answer from per-Category results and its RM spending a month. */
export function householdForecast(
  results: Record<string, CategoryResult>, spending: Record<string, number>,
  monthlySalary: number, horizonMonths: number, labels: Record<string, string>,
): Household | null {
  const forecasts: Record<string, CategoryForecast> = {};
  let totalCurrent = 0, totalFinal = 0, totalLow = 0, totalHigh = 0;
  let pastWeightedSum = 0, pastWeight = 0;
  let latestRealDate: string | null = null;

  for (const [div, amount] of inOrder(spending)) {
    if (!(amount > 0)) continue;
    const result = results[div];
    if (!result) continue;
    if (latestRealDate === null) latestRealDate = result.latest_real_date ?? null;

    const rows = result.forecast;
    const firstIndex = rows[0].base_index || rows[0].predicted_index;   // the Latest real month's index
    const finalIndex = rows[rows.length - 1].predicted_index;
    const projected = rows.map((r) => amount * (r.predicted_index / firstIndex));
    const final = projected[projected.length - 1];

    forecasts[div] = {
      category_name: labels[div] ?? div,
      current_rm: amount,
      projected_final_rm: pyRound(final, 2),
      change_rm: pyRound(final - amount, 2),
      change_pct: pyRound(((finalIndex - firstIndex) / firstIndex) * 100, 2),
      projected_amounts: projected,
      past_12m_change_pct: result.past_12m_change_pct,
    };
    totalCurrent += amount;
    totalFinal += final;
    totalLow += (amount * rows[rows.length - 1].lower_bound) / firstIndex;
    totalHigh += (amount * rows[rows.length - 1].upper_bound) / firstIndex;

    const past = result.past_12m_change_pct;
    if (past !== null && past !== undefined) {
      pastWeightedSum += amount * past;
      pastWeight += amount;
    }
  }

  const ordered = inOrder(forecasts).map(([, c]) => c);
  if (ordered.length === 0) return null;
  const byChange = [...ordered].sort((a, b) => b.change_pct - a.change_pct);

  return {
    pressure: rankPressure(forecasts),
    cumulative_extra_rm: pyRound(cumulativeExtra(forecasts, totalCurrent), 2),
    category_forecasts: forecasts,
    total_current: pyRound(totalCurrent, 2),
    total_projected_final: pyRound(totalFinal, 2),
    felt_inflation_pct: pyRound(((totalFinal - totalCurrent) / totalCurrent) * 100, 2),
    personal_past_12m_pct: pastWeight > 0 ? pyRound(pastWeightedSum / pastWeight, 2) : null,
    total_projected_low: pyRound(totalLow, 2),
    total_projected_high: pyRound(totalHigh, 2),
    biggest_leak: { name: byChange[0].category_name, change_pct: byChange[0].change_pct },
    biggest_saving: { name: byChange[byChange.length - 1].category_name, change_pct: byChange[byChange.length - 1].change_pct },
    current_surplus: pyRound(monthlySalary - totalCurrent, 2),
    projected_surplus: pyRound(monthlySalary - totalFinal, 2),
    horizon_months: horizonMonths,
    latest_real_date: latestRealDate,
  };
}
