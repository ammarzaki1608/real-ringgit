import { describe, expect, it } from "vitest";
import { cardContent } from "./summaryCard";
import type { Household } from "./budget";

const household = {
  latest_real_date: "2026-10-01",
  total_current: 2950,
  total_projected_final: 3032.4,
  felt_inflation_pct: 2.79,
  pressure: [
    { div: "01", name: "Food", change_rm: 41.2, share_pct: 50.1 },
    { div: "04", name: "Housing & utilities", change_rm: 18.1, share_pct: 22 },
    { div: "11", name: "Eating out", change_rm: 12.4, share_pct: 15.1 },
    { div: "07", name: "Transport", change_rm: 9.9, share_pct: 12 },
    { div: "03", name: "Clothing", change_rm: -1.2, share_pct: 0 },
  ],
} as unknown as Household;

describe("cardContent", () => {
  const card = cardContent(household, { state: "Selangor", horizon: 12, income: 6500, pay_rise: 3 }, "en");

  it("leads with the monthly increase and when it applies", () => {
    expect(card.figure).toBe("+RM82");
    expect(card.figureLabel).toBe("more a month by Oct 2027 than in Oct 2026");
    expect(card.context).toBe("Selangor, next 12 months");
  });

  it("lists the three categories adding the most, with their share", () => {
    expect(card.rows).toEqual([
      { name: "Food", amount: "+RM41", share: 50 },
      { name: "Housing & utilities", amount: "+RM18", share: 22 },
      { name: "Eating out", amount: "+RM12", share: 15 },
    ]);
  });

  it("never shows income, pay or what the household spends, because it is made to be sent to others", () => {
    const text = JSON.stringify(card);
    expect(text).not.toMatch(/6,?500|2,?950|3,?032|pay|income/i);
  });

  it("speaks Bahasa Melayu when the page does", () => {
    const ms = cardContent(household, { state: "Selangor", horizon: 12, income: 0, pay_rise: null }, "ms");
    expect(ms.figureLabel).toBe("lagi sebulan menjelang Okt 2027 berbanding Okt 2026");
    expect(ms.context).toBe("Selangor, 12 bulan akan datang");
  });

  it("says less, not a negative more, when costs fall", () => {
    const falling = { ...household, total_projected_final: 2900 } as Household;
    const c = cardContent(falling, { state: "Selangor", horizon: 12, income: 0, pay_rise: null }, "en");
    expect(c.figure).toBe("−RM50");
    expect(c.figureLabel).toBe("less a month by Oct 2027 than in Oct 2026");
  });
});
