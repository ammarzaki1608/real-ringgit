import { describe, expect, it } from "vitest";
import { askBody, errorKey } from "./assistant";
import type { Household } from "./budget";

const household = {
  total_current: 2950,
  total_projected_final: 3032.4,
  felt_inflation_pct: 2.79,
  pressure: [
    { div: "01", name: "Food", change_rm: 41.2, share_pct: 50.1 },
    { div: "04", name: "Housing & utilities", change_rm: 18.1, share_pct: 22 },
    { div: "11", name: "Eating out", change_rm: 12.4, share_pct: 15.1 },
    { div: "07", name: "Transport", change_rm: 9.9, share_pct: 12 },
    { div: "06", name: "Health", change_rm: 0.5, share_pct: 0.6 },
    { div: "09", name: "Recreation", change_rm: 0.2, share_pct: 0.2 },
    { div: "03", name: "Clothing", change_rm: -1.2, share_pct: 0 },
  ],
} as unknown as Household;

describe("askBody", () => {
  const body = askBody("Kenapa makanan naik?", household, { state: "Selangor", horizon: 12 });

  it("sends the question, the state and the household's summary numbers", () => {
    expect(body).toEqual({
      question: "Kenapa makanan naik?",
      state: "Selangor",
      horizon_months: 12,
      household: {
        horizon_months: 12,
        monthly_increase_rm: 82.4,
        cost_of_living_rate_pct: 2.79,
        biggest_pressures: [
          { division: "01", change_rm: 41.2, share_pct: 50.1 },
          { division: "04", change_rm: 18.1, share_pct: 22 },
          { division: "11", change_rm: 12.4, share_pct: 15.1 },
          { division: "07", change_rm: 9.9, share_pct: 12 },
          { division: "06", change_rm: 0.5, share_pct: 0.6 },
        ],
      },
    });
  });

  it("never sends income, pay or what the household spends", () => {
    expect(JSON.stringify(body)).not.toMatch(/income|pay|2950|3032|spend/i);
  });

  it("trims the question and keeps it short enough for the API", () => {
    expect(askBody("  hi  ", household, { state: "Selangor", horizon: 3 }).question).toBe("hi");
    expect(askBody("x".repeat(900), household, { state: "Selangor", horizon: 3 }).question).toHaveLength(500);
  });
});

describe("errorKey", () => {
  it("tells people to slow down when they hit the per-minute limit, and to retry otherwise", () => {
    expect(errorKey(429)).toBe("askTooFast");
    expect(errorKey(503)).toBe("askBusy");
    expect(errorKey(0)).toBe("askOffline");
  });
});
