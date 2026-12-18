"""Unit tests for budget.py. Run: python -m unittest app/streamlit/test_budget.py"""

import unittest

from budget import cumulative_extra, household_forecast, rank_pressure, salary_check, what_if_savings


def cat(name, current, amounts):
    """A category forecast shaped like calculate_budget_forecast builds it."""
    final = amounts[-1]
    return {
        "category_name": name,
        "current_rm": current,
        "change_rm": round(final - current, 2),
        "change_pct": round((final - current) / current * 100, 2),
        "projected_amounts": amounts,
    }


# Food: big spend, small % rise. Clothing: small spend, big % rise.
CATS = {
    "01": cat("Food", 900, [905, 910, 918]),        # +18 RM, +2.0%
    "03": cat("Clothing", 50, [51, 52, 52.5]),      # +2.5 RM, +5.0%
    "07": cat("Transport", 400, [400, 398, 396]),   # -4 RM
}
TOTAL_NOW = 900 + 50 + 400


class RankPressure(unittest.TestCase):
    def test_ranks_by_ringgit_not_percent(self):
        rows = rank_pressure(CATS)
        self.assertEqual([r["name"] for r in rows], ["Food", "Clothing", "Transport"])
        # Clothing rises faster in %, but Food adds far more RM
        self.assertGreater(rows[1]["change_pct"], rows[0]["change_pct"])

    def test_shares_cover_only_rising_categories(self):
        rows = {r["name"]: r for r in rank_pressure(CATS)}
        self.assertAlmostEqual(rows["Food"]["share_pct"], round(18 / 20.5 * 100, 1))
        self.assertAlmostEqual(rows["Clothing"]["share_pct"], round(2.5 / 20.5 * 100, 1))
        self.assertEqual(rows["Transport"]["share_pct"], 0.0)

    def test_nothing_rising(self):
        rows = rank_pressure({"07": CATS["07"]})
        self.assertEqual(rows[0]["share_pct"], 0.0)


class CumulativeExtra(unittest.TestCase):
    def test_sums_every_month_not_just_the_last(self):
        # month totals: 1356, 1360, 1366.5 vs 1350 today -> 6 + 10 + 16.5
        self.assertAlmostEqual(cumulative_extra(CATS, TOTAL_NOW), 32.5)


class SalaryCheck(unittest.TestCase):
    def test_pay_fell_behind(self):
        out = salary_check(3.0, 2.0, 4000, 1350, 1366.5)
        self.assertEqual(out["real_change_pts"], -1.0)
        self.assertEqual(out["needed_raise_rm"], 16.5)
        self.assertAlmostEqual(out["needed_raise_pct"], round(16.5 / 4000 * 100, 2))

    def test_no_pay_rise_given(self):
        out = salary_check(3.0, None, 4000, 1350, 1366.5)
        self.assertIsNone(out["real_change_pts"])
        self.assertEqual(out["needed_raise_rm"], 16.5)

    def test_falling_costs_need_no_raise(self):
        out = salary_check(1.0, 0.0, 4000, 1350, 1340)
        self.assertEqual(out["needed_raise_rm"], 0.0)

    def test_zero_salary_has_no_percentage(self):
        self.assertIsNone(salary_check(1.0, 0.0, 0, 1350, 1366.5)["needed_raise_pct"])


class WhatIf(unittest.TestCase):
    def test_cut_food_by_ten_percent(self):
        out = what_if_savings(CATS, {"01": 10})
        self.assertAlmostEqual(out["monthly_rm"], 91.8)                       # 10% of 918
        self.assertAlmostEqual(out["horizon_rm"], round((905 + 910 + 918) * 0.1, 2))

    def test_no_cuts_and_unknown_categories(self):
        self.assertEqual(what_if_savings(CATS, {"01": 0, "99": 20}), {"monthly_rm": 0.0, "horizon_rm": 0.0})


if __name__ == "__main__":
    unittest.main()


def api_result(base, finals, lows, highs, past=None):
    """One category as the API's /forecasts returns it: a forecast list per month."""
    return {
        "forecast": [
            {"step": i + 1, "base_index": base, "predicted_index": p, "lower_bound": lo, "upper_bound": hi}
            for i, (p, lo, hi) in enumerate(zip(finals, lows, highs))
        ],
        "past_12m_change_pct": past,
        "latest_real_date": "2026-10-01",
    }


class HouseholdForecast(unittest.TestCase):
    RESULTS = {
        "01": api_result(100.0, [101.0, 102.0], [100.0, 100.5], [102.0, 103.5], past=2.0),
        "07": api_result(200.0, [199.0, 198.0], [196.0, 194.0], [202.0, 202.0], past=-1.0),
    }
    SPENDING = {"01": 900, "07": 400, "03": 0}
    LABELS = {"01": "Food", "07": "Transport"}

    def test_scales_index_change_onto_each_categorys_ringgit(self):
        r = household_forecast(self.RESULTS, self.SPENDING, 5000, 2, self.LABELS)
        food = r["category_forecasts"]["01"]
        self.assertEqual(food["projected_amounts"], [909.0, 918.0])
        self.assertEqual(food["change_rm"], 18.0)
        self.assertEqual(food["change_pct"], 2.0)
        self.assertEqual(r["category_forecasts"]["07"]["change_rm"], -4.0)

    def test_household_totals_range_and_surplus(self):
        r = household_forecast(self.RESULTS, self.SPENDING, 5000, 2, self.LABELS)
        self.assertEqual(r["total_current"], 1300)
        self.assertEqual(r["total_projected_final"], 1314.0)
        self.assertEqual(r["total_projected_low"], 900 * 1.005 + 400 * 0.97)
        self.assertEqual(r["total_projected_high"], round(900 * 1.035 + 400 * 1.01, 2))
        self.assertEqual(r["cumulative_extra_rm"], (909 + 398 - 1300) + (918 + 396 - 1300))
        self.assertEqual(r["projected_surplus"], 5000 - 1314.0)
        self.assertEqual(r["felt_inflation_pct"], round(14 / 1300 * 100, 2))

    def test_past_12_months_is_weighted_by_the_users_spending(self):
        r = household_forecast(self.RESULTS, self.SPENDING, 5000, 2, self.LABELS)
        self.assertEqual(r["personal_past_12m_pct"], round((900 * 2.0 + 400 * -1.0) / 1300, 2))

    def test_biggest_mover_each_way_and_pressure_in_ringgit(self):
        r = household_forecast(self.RESULTS, self.SPENDING, 5000, 2, self.LABELS)
        self.assertEqual(r["biggest_leak"]["name"], "Food")
        self.assertEqual(r["biggest_saving"]["name"], "Transport")
        self.assertEqual([p["div"] for p in r["pressure"]], ["01", "07"])

    def test_skips_categories_the_api_did_not_return(self):
        r = household_forecast({"01": self.RESULTS["01"]}, self.SPENDING, 5000, 2, self.LABELS)
        self.assertEqual(list(r["category_forecasts"]), ["01"])
        self.assertIsNone(household_forecast({}, self.SPENDING, 5000, 2, self.LABELS))

    def test_no_spending_means_no_answer(self):
        self.assertIsNone(household_forecast(self.RESULTS, {"01": 0}, 5000, 2, self.LABELS))
