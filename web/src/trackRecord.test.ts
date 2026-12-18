import { describe, expect, it } from "vitest";
import { summariseTrackRecord, type Scorecard } from "./trackRecord";

const card = (by_horizon: Scorecard["by_horizon"]): Scorecard => ({
  generated_at: "2026-12-03T03:06:09+00:00",
  latest_actual_date: "2026-10-01",
  published_months: ["2026-08-01", "2026-09-01", "2026-10-01"],
  scored_forecasts: 624,
  by_horizon,
});

describe("summariseTrackRecord", () => {
  it("reports the live December scorecard honestly: about as close as assuming no change", () => {
    const s = summariseTrackRecord(card({
      "1": { n: 416, base_months: 2, mae_pp: 0.231, naive_mae_pp: 0.227, rel_mae: 1.018, coverage_80: 0.861 },
    }))!;
    expect(s.months).toBe(3);
    expect(s.scored).toBe(624);
    expect(s.horizons).toEqual([{ h: 1, errorPts: 0.23, verdict: "similar", coveragePct: 86 }]);
  });

  it("says better or worse only when the gap to the no-change guess is clear (5% either way)", () => {
    const s = summariseTrackRecord(card({
      "3": { n: 10, base_months: 1, mae_pp: 0.4, naive_mae_pp: 0.5, rel_mae: 0.94, coverage_80: 0.8 },
      "1": { n: 10, base_months: 1, mae_pp: 0.3, naive_mae_pp: 0.2, rel_mae: 1.06, coverage_80: 0.7 },
      "6": { n: 10, base_months: 1, mae_pp: 0.5, naive_mae_pp: 0.5, rel_mae: 0.95, coverage_80: 0.8 },
    }))!;
    expect(s.horizons.map((x) => [x.h, x.verdict])).toEqual([[1, "worse"], [3, "better"], [6, "similar"]]);
  });

  it("returns null when nothing has been checked yet, so the page shows no empty panel", () => {
    expect(summariseTrackRecord(card({}))).toBeNull();
    expect(summariseTrackRecord(null)).toBeNull();
  });
});
