"""
Budget answers: pure functions behind the personal calculator's four answers.

No Streamlit and no API calls, so they can be unit-tested on their own
(see test_budget.py). Each category forecast is a dict with:
  category_name, current_rm, change_rm, change_pct, projected_amounts (months 1..h)
"""


def rank_pressure(category_forecasts: dict) -> list:
    """
    Categories ordered by the extra RM per month they add by the end of the
    horizon (spending x expected rise), with each one's share of the total
    increase. Only categories that add cost count towards the share.
    """
    rows = [
        {"div": div, "name": c["category_name"], "change_rm": c["change_rm"],
         "change_pct": c["change_pct"], "current_rm": c["current_rm"]}
        for div, c in category_forecasts.items()
    ]
    rows.sort(key=lambda r: r["change_rm"], reverse=True)
    total_up = sum(r["change_rm"] for r in rows if r["change_rm"] > 0)
    for r in rows:
        r["share_pct"] = (
            round(r["change_rm"] / total_up * 100, 1)
            if total_up > 0 and r["change_rm"] > 0 else 0.0
        )
    return rows


def cumulative_extra(category_forecasts: dict, total_current: float) -> float:
    """Extra RM needed over months 1..h combined, versus spending today."""
    months = min(len(c["projected_amounts"]) for c in category_forecasts.values())
    return sum(
        sum(c["projected_amounts"][m] for c in category_forecasts.values()) - total_current
        for m in range(months)
    )


def salary_check(personal_past_12m_pct, pay_rise_pct, monthly_salary,
                 total_current, total_projected_final) -> dict:
    """
    Is pay keeping up?
    - backward: last 12 months' pay rise vs the user's own inflation over the
      same 12 months (real income change, in percentage points)
    - forward: the monthly raise needed to keep today's leftover unchanged once
      spending reaches its projected level
    """
    out = {"real_change_pts": None, "needed_raise_rm": None, "needed_raise_pct": None}
    if pay_rise_pct is not None and personal_past_12m_pct is not None:
        out["real_change_pts"] = round(pay_rise_pct - personal_past_12m_pct, 2)
    extra = total_projected_final - total_current
    out["needed_raise_rm"] = round(max(extra, 0.0), 2)
    if monthly_salary > 0:
        out["needed_raise_pct"] = round(max(extra, 0.0) / monthly_salary * 100, 2)
    return out


def what_if_savings(category_forecasts: dict, cuts_pct: dict) -> dict:
    """
    Effect of spending less in some categories, assuming prices still follow
    the forecast. cuts_pct = {division: percent to cut}. Returns the RM saved
    in the final forecast month and over the whole horizon.
    """
    monthly, total = 0.0, 0.0
    for div, cut in cuts_pct.items():
        c = category_forecasts.get(div)
        if not c or cut <= 0:
            continue
        share = cut / 100
        monthly += c["projected_amounts"][-1] * share
        total += sum(c["projected_amounts"]) * share
    return {"monthly_rm": round(monthly, 2), "horizon_rm": round(total, 2)}


def household_forecast(results: dict, spending: dict, monthly_salary: float,
                       horizon_months: int, labels: dict):
    """
    The household's forecast from per-category API results.

    results  = {division: {"forecast": [month rows], "past_12m_change_pct", "latest_real_date"}}
               where each month row has predicted_index, lower_bound, upper_bound and
               base_index (the latest real CPI, the point change is measured from).
    spending = {division: RM a month}; categories at 0 are ignored.
    Returns None when nothing can be forecast.

    This is the reference implementation: web/src/budget.ts must give the same
    numbers, checked by the golden cases in web/src/golden.json.
    """
    active = {d: v for d, v in spending.items() if v > 0}
    category_forecasts = {}
    total_current = total_final = total_low = total_high = 0
    past_weighted_sum = past_weight = 0
    latest_real_date = None

    for div, amount in active.items():
        result = results.get(div)
        if result is None:
            continue
        if latest_real_date is None:
            latest_real_date = result.get("latest_real_date")

        rows = result["forecast"]
        first_index = rows[0].get("base_index") or rows[0]["predicted_index"]   # today's real index
        final_index = rows[-1]["predicted_index"]
        projected_amounts = [amount * (r["predicted_index"] / first_index) for r in rows]

        category_forecasts[div] = {
            "category_name": labels.get(div, div),
            "current_rm": amount,
            "projected_final_rm": round(projected_amounts[-1], 2),
            "change_rm": round(projected_amounts[-1] - amount, 2),
            "change_pct": round((final_index - first_index) / first_index * 100, 2),
            "forecast_raw": rows,
            "projected_amounts": projected_amounts,
        }
        total_current += amount
        total_final += projected_amounts[-1]
        # 80% range for the final month, scaled onto the user's RM amount
        total_low += amount * rows[-1]["lower_bound"] / first_index
        total_high += amount * rows[-1]["upper_bound"] / first_index

        # realised change over the past 12 months (same basis as the official rate)
        past = result.get("past_12m_change_pct")
        category_forecasts[div]["past_12m_change_pct"] = past
        if past is not None:
            past_weighted_sum += amount * past
            past_weight += amount

    if not category_forecasts:
        return None

    by_change = sorted(category_forecasts.values(), key=lambda c: c["change_pct"], reverse=True)
    return {
        "pressure": rank_pressure(category_forecasts),
        "cumulative_extra_rm": round(cumulative_extra(category_forecasts, total_current), 2),
        "category_forecasts": category_forecasts,
        "total_current": round(total_current, 2),
        "total_projected_final": round(total_final, 2),
        # the household's own rate: category changes weighted by its own spending
        "felt_inflation_pct": round((total_final - total_current) / total_current * 100, 2),
        "personal_past_12m_pct": round(past_weighted_sum / past_weight, 2) if past_weight > 0 else None,
        "total_projected_low": round(total_low, 2),
        "total_projected_high": round(total_high, 2),
        "biggest_leak": {"name": by_change[0]["category_name"], "change_pct": by_change[0]["change_pct"]},
        "biggest_saving": {"name": by_change[-1]["category_name"], "change_pct": by_change[-1]["change_pct"]},
        "current_surplus": round(monthly_salary - total_current, 2),
        "projected_surplus": round(monthly_salary - total_final, 2),
        "horizon_months": horizon_months,
        "latest_real_date": latest_real_date,
    }
