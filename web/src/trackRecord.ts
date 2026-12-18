// The Track record: how forecasts the pipeline actually published compared with
// the figures DOSM released afterwards (forecasts/scorecard.json, written on the 3rd).

export interface HorizonScore {
  n: number;
  base_months: number;
  mae_pp: number;        // average error of the forecast price change, percentage points
  naive_mae_pp: number;  // the same for "prices stay where they are"
  rel_mae: number;       // mae_pp / naive_mae_pp; below 1 beats the no-change guess
  coverage_80: number;   // share of real figures inside the 80% range
}

export interface Scorecard {
  generated_at: string;
  latest_actual_date: string;
  published_months: string[];
  scored_forecasts: number;
  by_horizon: Record<string, HorizonScore>;
}

export type Verdict = "better" | "similar" | "worse";

export interface TrackRecord {
  months: number;
  scored: number;
  horizons: { h: number; errorPts: number; verdict: Verdict; coveragePct: number }[];
}

/** Within 5% of the no-change guess counts as "about as close". */
function verdict(relMae: number): Verdict {
  if (relMae < 0.95) return "better";
  if (relMae > 1.05) return "worse";
  return "similar";
}

export function summariseTrackRecord(card: Scorecard | null): TrackRecord | null {
  if (!card) return null;
  const horizons = Object.entries(card.by_horizon ?? {})
    .map(([h, s]) => ({
      h: Number(h),
      errorPts: Math.round(s.mae_pp * 100) / 100,
      verdict: verdict(s.rel_mae),
      coveragePct: Math.round(s.coverage_80 * 100),
    }))
    .sort((a, b) => a.h - b.h);
  if (horizons.length === 0) return null;
  return { months: card.published_months.length, scored: card.scored_forecasts, horizons };
}
