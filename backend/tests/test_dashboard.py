"""Dashboard figures against a small known dataset. Today is 2026-12-06."""

from datetime import datetime

import pytest

from backend.app import clock
from backend.app.routers.dashboard import month_starts

from .conftest import NOW

K = 100_00  # cents in $100; amounts below are written in hundreds of dollars


@pytest.fixture
def data(client, make):
    org = make.org()
    c = make.contact(organization_id=org["id"])
    d = {}
    d["N1"] = make.deal("N1", value=100 * K, stage="new", close_date="2027-01-10")
    d["P1"] = make.deal("P1", value=200 * K, stage="proposal", close_date="2026-12-01")  # late
    d["G1"] = make.deal("G1", value=400 * K, stage="negotiation", probability=80, close_date="2027-02-01")
    d["W1"] = make.deal("W1", value=500 * K, stage="won", close_date="2026-12-02")
    d["W2"] = make.deal("W2", value=300 * K, stage="won", close_date="2026-06-15")
    d["W3"] = make.deal("W3", value=700 * K, stage="won", close_date="2025-11-15")  # 13 months ago
    d["L1"] = make.deal("L1", value=150 * K, stage="new")
    for s in ("qualified", "proposal", "lost"):
        client.patch(f"/api/deals/{d['L1']['id']}", json={"stage": s})
    client.patch(f"/api/deals/{d['L1']['id']}", json={"close_date": "2026-10-05"})

    make.activity(contact_id=c["id"], description="Overdue", follow_up_date="2026-12-03", occurred_at="2026-11-20T09:00:00")
    make.activity(contact_id=c["id"], description="Overdue but done", follow_up_date="2026-12-01", done=True, occurred_at="2026-11-19T09:00:00")
    make.activity(deal_id=d["N1"]["id"], description="Due today", follow_up_date="2026-12-06", occurred_at="2026-11-21T09:00:00")
    make.activity(contact_id=c["id"], description="In 14 days", follow_up_date="2026-12-20", occurred_at="2026-11-22T09:00:00")
    make.activity(contact_id=c["id"], description="In 15 days", follow_up_date="2026-12-21", occurred_at="2026-11-23T09:00:00")
    return d


def get(client):
    r = client.get("/api/dashboard")
    assert r.status_code == 200
    return r.json()


# R-DASH-1
def test_kpis(client, data):
    k = get(client)["kpis"]
    assert k["open_pipeline"] == {"value": 700 * K, "count": 3, "late": 1}
    assert k["expected_revenue"] == 10 * K + 100 * K + 320 * K
    assert k["won_this_month"] == {"value": 500 * K, "count": 1}
    assert k["won_12_months"] == {"value": 800 * K, "count": 2}
    assert k["win_rate"] == {"rate": pytest.approx(2 / 3), "won": 2, "lost": 1}
    assert k["overdue_follow_ups"] == 1


def test_win_rate_with_no_closed_deals(client):
    assert get(client)["kpis"]["win_rate"]["rate"] is None


# R-DASH-2, R-DASH-3
def test_monthly_series(client, data):
    m = get(client)["monthly"]
    assert [x["month"] for x in m] == [f"2026-{i:02d}" for i in range(1, 13)]
    by = {x["month"]: x for x in m}
    assert by["2026-06"] == {"month": "2026-06", "won_value": 300 * K, "won_count": 1, "lost_value": 0, "lost_count": 0}
    assert by["2026-10"]["lost_count"] == 1 and by["2026-10"]["lost_value"] == 150 * K
    assert by["2026-12"]["won_value"] == 500 * K
    assert by["2026-03"] == {"month": "2026-03", "won_value": 0, "won_count": 0, "lost_value": 0, "lost_count": 0}
    assert sum(x["won_value"] for x in m) == 800 * K  # W3 is outside the window


@pytest.mark.parametrize(
    "today,first,last",
    [
        (datetime(2026, 12, 31, 23, 59), "2026-01-01", "2026-12-01"),
        (datetime(2027, 1, 1, 0, 0), "2026-02-01", "2027-01-01"),
        (datetime(2026, 3, 31), "2025-04-01", "2026-03-01"),
    ],
)
def test_month_window_at_edges(today, first, last):
    months = month_starts(today.date())
    assert (months[0].isoformat(), months[-1].isoformat(), len(months)) == (first, last, 12)


# R-DASH-4, R-DASH-5
def test_funnel_and_stages(client, data):
    body = get(client)
    steps = {s["stage"]: (s["value"], s["count"]) for s in body["funnel"]["steps"]}
    assert steps == {
        "new": (2350 * K, 7),
        "qualified": (2250 * K, 6),
        "proposal": (2250 * K, 6),
        "negotiation": (1900 * K, 4),
        "won": (1500 * K, 3),
    }
    assert body["funnel"]["lost"] == {"value": 150 * K, "count": 1}
    stages = {s["stage"]: s for s in body["stages"]}
    assert [s["stage"] for s in body["stages"]] == ["new", "qualified", "proposal", "negotiation"]
    assert stages["negotiation"] == {"stage": "negotiation", "value": 400 * K, "expected": 320 * K, "count": 1}
    assert stages["qualified"] == {"stage": "qualified", "value": 0, "expected": 0, "count": 0}


# R-DASH-6
def test_follow_ups(client, data):
    f = get(client)["follow_ups"]
    assert [a["description"] for a in f["overdue"]] == ["Overdue"]
    assert [a["description"] for a in f["upcoming"]] == ["Due today", "In 14 days"]
    assert f["upcoming"][0]["deal_name"] == "N1"
    assert f["overdue"][0]["contact_name"] == "Dana Ortiz"


# R-DASH-7
def test_recent_activity(client, make):
    c = make.contact()
    for i in range(20):
        make.activity(contact_id=c["id"], description=f"A{i}", occurred_at=NOW.replace(hour=0, minute=i).isoformat())
    clock.freeze(NOW.replace(hour=0, minute=10, second=30))
    d = make.deal("Moved")
    recent = get(client)["recent"]
    assert len(recent) == 15
    assert [e["at"] for e in recent] == sorted((e["at"] for e in recent), reverse=True)
    descs = [e["description"] for e in recent]
    assert descs[0] == "A19" and "Created at New" in descs and descs[-1] == "A6"
    assert d


# R-DASH-8
def test_figures_follow_changes(client, make, data):
    before = get(client)
    client.post(f"/api/deals/{data['G1']['id']}/move", json={"stage": "won"})
    after = get(client)
    assert after["kpis"]["won_this_month"] == {"value": 900 * K, "count": 2}
    assert after["kpis"]["open_pipeline"]["value"] == before["kpis"]["open_pipeline"]["value"] - 400 * K
    assert after["recent"][0]["description"] == "Moved from Negotiation to Won"

    c = make.contact("Tom")
    a = make.activity(contact_id=c["id"], description="Send case study", follow_up_date="2026-12-07")
    upcoming = get(client)["follow_ups"]["upcoming"]
    assert "Send case study" in [x["description"] for x in upcoming]
    client.patch(f"/api/activities/{a['id']}", json={"done": True})
    assert "Send case study" not in [x["description"] for x in get(client)["follow_ups"]["upcoming"]]
