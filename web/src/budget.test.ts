import { describe, expect, it } from "vitest";
import golden from "./golden.json";
import { householdForecast, salaryCheck, whatIfSavings, resultsFromRows, pyRound } from "./budget";
import type { ForecastRow } from "./budget";

// Every number must match the Python reference (app/streamlit/budget.py).
function close(actual: unknown, expected: unknown, path = "$"): void {
  if (typeof expected === "number") {
    expect(typeof actual, path).toBe("number");
    expect(Math.abs((actual as number) - expected), `${path}: ${actual} vs ${expected}`).toBeLessThan(1e-9);
  } else if (Array.isArray(expected)) {
    expect(Array.isArray(actual), path).toBe(true);
    expect((actual as unknown[]).length, path).toBe(expected.length);
    expected.forEach((e, i) => close((actual as unknown[])[i], e, `${path}[${i}]`));
  } else if (expected !== null && typeof expected === "object") {
    expect(Object.keys(actual as object).sort(), path).toEqual(Object.keys(expected).sort());
    for (const [k, v] of Object.entries(expected)) close((actual as Record<string, unknown>)[k], v, `${path}.${k}`);
  } else {
    expect(actual, path).toEqual(expected);
  }
}

const rows = golden.rows as ForecastRow[];

describe("household forecast matches the Python reference", () => {
  for (const c of golden.households) {
    it(c.name, () => {
      const results = resultsFromRows(rows, "Selangor", c.horizon);
      const household = householdForecast(results, c.spending, c.income, c.horizon, golden.labels);
      if (c.expected === null) {
        expect(household).toBeNull();
        return;
      }
      close(household, c.expected.household);
      const h = household!;
      close(salaryCheck(h.personal_past_12m_pct, c.pay_rise, c.income, h.total_current, h.total_projected_final),
        c.expected.salary);
      close(whatIfSavings(h.category_forecasts, c.cuts as Record<string, number>), c.expected.what_if);
    });
  }
});

describe("pyRound rounds like Python's round(x, 2)", () => {
  it.each([
    [2.675, 2.67],      // 2.675 is really 2.67499999... in binary
    [0.125, 0.12],      // an exact tie goes to the even digit
    [0.375, 0.38],
    [-1.005, -1.0],
    [388.2249999, 388.22],
  ])("%f -> %f", (x, want) => expect(pyRound(x, 2)).toBe(want));
});
