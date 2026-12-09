from __future__ import annotations

from collections import defaultdict
from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, select

from .. import clock, rules
from ..db import deal, deal_stage_change
from ..deps import get_conn
from ..queries import follow_ups, recent

router = APIRouter(tags=["dashboard"])

UPCOMING_DAYS = 14


def month_starts(today: date, n: int = 12) -> list[date]:
    """First day of each of the last n months, oldest first, ending with this month."""
    y, m = today.year, today.month
    out = []
    for _ in range(n):
        out.append(date(y, m, 1))
        m -= 1
        if m == 0:
            y, m = y - 1, 12
    return out[::-1]


@router.get("/dashboard")
def dashboard(conn: Connection = Depends(get_conn)):
    """R-DASH-1..8: every figure from current data, in one response."""
    today = clock.today()
    deals = [dict(r._mapping) for r in conn.execute(select(deal.c.id, deal.c.stage, deal.c.value, deal.c.probability, deal.c.close_date))]
    history: dict[int, list[str]] = defaultdict(list)
    for r in conn.execute(select(deal_stage_change.c.deal_id, deal_stage_change.c.to_stage)):
        history[r.deal_id].append(r.to_stage)
    for d in deals:
        d["history"] = history[d["id"]]

    months = month_starts(today)
    window_start = months[0]
    monthly = {m.strftime("%Y-%m"): {"won_value": 0, "won_count": 0, "lost_value": 0, "lost_count": 0} for m in months}
    this_month = today.strftime("%Y-%m")
    for d in deals:
        if d["stage"] not in rules.CLOSED_STAGES or not d["close_date"]:
            continue
        key = d["close_date"][:7]
        if key in monthly and d["close_date"] <= today.isoformat():
            monthly[key][f"{d['stage']}_value"] += d["value"]
            monthly[key][f"{d['stage']}_count"] += 1

    won_12 = sum(m["won_count"] for m in monthly.values())
    lost_12 = sum(m["lost_count"] for m in monthly.values())
    open_t = rules.open_totals(deals)
    late = sum(1 for d in deals if rules.is_late(d["stage"], date.fromisoformat(d["close_date"]) if d["close_date"] else None, today))

    stages = []
    for s in rules.OPEN_STAGES:
        t = rules.open_totals(d for d in deals if d["stage"] == s)
        stages.append({"stage": s, **t})

    overdue = follow_ups(conn, before=today)
    upcoming = follow_ups(conn, start=today, end=today + timedelta(days=UPCOMING_DAYS))

    return {
        "today": today.isoformat(),
        "window_start": window_start.isoformat(),
        "kpis": {
            "won_this_month": {"value": monthly[this_month]["won_value"], "count": monthly[this_month]["won_count"]},
            "won_12_months": {"value": sum(m["won_value"] for m in monthly.values()), "count": won_12},
            "open_pipeline": {"value": open_t["value"], "count": open_t["count"], "late": late},
            "expected_revenue": open_t["expected"],
            "win_rate": {
                "rate": (won_12 / (won_12 + lost_12)) if (won_12 + lost_12) else None,
                "won": won_12,
                "lost": lost_12,
            },
            "overdue_follow_ups": len(overdue),
        },
        "monthly": [{"month": k, **v} for k, v in monthly.items()],
        "funnel": rules.funnel(deals),
        "stages": stages,
        "follow_ups": {"overdue": overdue, "upcoming": upcoming},
        "recent": recent(conn, 15),
    }
