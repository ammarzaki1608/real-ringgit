"""
Write web/src/golden.json: inputs and the Python reference answers that
web/src/budget.ts and web/src/profile.ts must reproduce.

The Python in app/streamlit/ is the reference implementation (see
docs/adr/0001-static-site-reads-a-public-forecast-file.md). Re-run this after
changing budget.py or user_profile.py, then run the web tests:

    python web/scripts/make_golden.py
    cd web && npm test
"""

import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "app" / "streamlit"))

from budget import household_forecast, salary_check, what_if_savings  # noqa: E402
from user_profile import decode_profile, encode_profile  # noqa: E402

STATES = [
    "Johor", "Kedah", "Kelantan", "Melaka", "Negeri Sembilan", "Pahang", "Perak", "Perlis",
    "Pulau Pinang", "Sabah", "Sarawak", "Selangor", "Terengganu",
    "W.P. Kuala Lumpur", "W.P. Labuan", "W.P. Putrajaya",
]
LABELS = {"01": "Food", "03": "Clothing", "04": "Housing", "06": "Health", "07": "Transport",
          "09": "Recreation", "10": "Education", "11": "Restaurants"}


def rows_for(state, div, base, monthly_growth, band, past, months=12):
    """Public forecast-file rows for one series: steady growth, a widening 80% range."""
    out = []
    for h in range(1, months + 1):
        p = round(base * (1 + monthly_growth) ** h, 3)
        width = band * math.sqrt(h)
        out.append({
            "state": state, "division": div, "h": h,
            "base_date": "2026-10-01", "base_index": base,
            "past_12m_change_pct": past,
            "target_date": f"{2026 + (10 + h - 1) // 12}-{(10 + h - 1) % 12 + 1:02d}-01",
            "predicted_index": p,
            "lower_bound": round(p * (1 - width), 3),
            "upper_bound": round(p * (1 + width * 1.2), 3),
        })
    return out


SERIES = {
    "01": (134.2, 0.0021, 0.004, 2.3),
    "03": (98.7, -0.0008, 0.006, -0.9),
    "04": (121.5, 0.0017, 0.003, 1.8),
    "06": (115.1, 0.0012, 0.003, 1.4),
    "07": (119.8, 0.0004, 0.007, 0.6),
    "09": (110.3, 0.0009, 0.005, None),          # past change missing
    "11": (140.9, 0.0028, 0.004, 3.1),
}
ROWS = [r for div, args in SERIES.items() for r in rows_for("Selangor", div, *args)]


def results_from_rows(rows, horizon):
    """What the API's /forecasts returns per category, built from the file's rows."""
    by_div = {}
    for r in rows:
        by_div.setdefault(r["division"], []).append(r)
    out = {}
    for div, rs in by_div.items():
        rs = sorted(rs, key=lambda r: r["h"])[:horizon]
        out[div] = {"forecast": rs, "past_12m_change_pct": rs[0]["past_12m_change_pct"],
                    "latest_real_date": rs[0]["base_date"]}
    return out


CASES = [
    {"name": "young family, 12 months, pay rise given",
     "spending": {"01": 1100, "04": 900, "07": 450, "11": 300, "06": 120, "03": 80},
     "income": 6500, "pay_rise": 3.0, "horizon": 12, "cuts": {"11": 50, "07": 10}},
    {"name": "3 months, one category getting cheaper",
     "spending": {"01": 600, "03": 400, "07": 250},
     "income": 3200, "pay_rise": None, "horizon": 3, "cuts": {}},
    {"name": "category with no forecast is skipped",
     "spending": {"01": 800, "10": 300}, "income": 4000, "pay_rise": 1.5, "horizon": 6, "cuts": {"01": 20}},
    {"name": "past change missing for one category",
     "spending": {"09": 200, "11": 500}, "income": 0, "pay_rise": 2.0, "horizon": 12, "cuts": {}},
    {"name": "nothing spent", "spending": {}, "income": 3000, "pay_rise": None, "horizon": 12, "cuts": {}},
]


def household_case(c):
    from user_profile import DIVISIONS
    spending = {d: c["spending"].get(d, 0) for d in DIVISIONS}     # same order the site uses
    result = household_forecast(results_from_rows(ROWS, c["horizon"]), spending,
                                c["income"], c["horizon"], LABELS)
    expected = None
    if result is not None:
        for cf in result["category_forecasts"].values():
            cf.pop("forecast_raw")
        expected = {
            "household": result,
            "salary": salary_check(result["personal_past_12m_pct"], c["pay_rise"], c["income"],
                                   result["total_current"], result["total_projected_final"]),
            "what_if": what_if_savings(result["category_forecasts"], c["cuts"]),
        }
    return {**c, "spending": spending, "expected": expected}


LINKS = [
    {"s": "Kedah", "inc": "5200", "h": "6", "sp": "01:900,04:700", "pr": "2.5"},
    {"s": "Atlantis", "inc": "abc", "h": "5", "sp": "01:99999,99:5,07:-20,04:x"},
    {"s": "Sabah", "inc": "999999", "pr": "500", "h": "12", "sp": ""},
    {"s": "Johor", "inc": "3000"},                                  # no sp: not a saved link
    {},
]


def link_case(params):
    profile, from_url = decode_profile(params, STATES, "Selangor")
    return {"params": params, "profile": profile, "from_url": from_url,
            "encoded": encode_profile(profile)}


def main():
    golden = {
        "_note": "Generated by web/scripts/make_golden.py from app/streamlit. Do not edit by hand.",
        "labels": LABELS,
        "rows": ROWS,
        "households": [household_case(c) for c in CASES],
        "links": [link_case(p) for p in LINKS],
    }
    out = ROOT / "web" / "src" / "golden.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(golden, indent=1) + "\n", encoding="utf-8", newline="\n")
    print(f"Wrote {out} ({len(CASES)} households, {len(LINKS)} links)")


if __name__ == "__main__":
    main()
