"""Sample data: counts, spread, consistency, and dates relative to today (C14)."""

from collections import Counter
from datetime import date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from backend.app import clock, rules, seed
from backend.app.db import contact, create_tables, make_engine, organization
from backend.app.main import create_app

DATES = [datetime(2026, 12, 6, 10, 0), datetime(2027, 1, 31, 23, 30), datetime(2026, 3, 1, 0, 5)]


@pytest.fixture(params=DATES, ids=lambda d: d.date().isoformat())
def now(request):
    clock.freeze(request.param)
    return request.param


def test_counts_and_spread(now):
    rows = seed.build(now)
    today = now.date()
    assert len(rows["organization"]) == 15
    assert len({o["industry"] for o in rows["organization"]}) >= 6
    assert len(rows["contact"]) == 40
    assert Counter(c["status"] for c in rows["contact"]) == {"lead": 15, "qualified": 12, "customer": 13}
    assert 1 <= sum(c["organization_id"] is None for c in rows["contact"]) <= 5

    deals = rows["deal"]
    assert len(deals) == 30
    stages = Counter(d["stage"] for d in deals)
    assert set(stages) == set(rules.STAGES)
    assert (stages["won"], stages["lost"]) == (10, 4)
    assert sum(stages[s] for s in rules.OPEN_STAGES) == 16
    late = [d for d in deals if rules.is_late(d["stage"], date.fromisoformat(d["close_date"]), today)]
    assert len(late) in (3, 4)
    assert min(d["value"] for d in deals) == 2_000_00 and max(d["value"] for d in deals) == 180_000_00
    assert any(d["probability"] != rules.USUAL_PROBABILITY[d["stage"]] for d in deals)  # some hand-set

    window = (today.replace(day=1) - timedelta(days=335)).replace(day=1)
    won = [date.fromisoformat(d["close_date"]) for d in deals if d["stage"] == "won"]
    assert all(window <= w <= today for w in won)
    assert any(w.month == today.month and w.year == today.year for w in won)  # won this month
    assert any(date.fromisoformat(d["close_date"]) > today for d in deals if d["stage"] in rules.OPEN_STAGES)

    acts = rows["activity"]
    assert 70 <= len(acts) <= 95
    pending = [a for a in acts if a["follow_up_date"] and not a["done"]]
    upcoming = [a for a in pending if today <= date.fromisoformat(a["follow_up_date"]) <= today + timedelta(days=14)]
    overdue = [a for a in pending if date.fromisoformat(a["follow_up_date"]) < today]
    assert 5 <= len(upcoming) <= 7 and 3 <= len(overdue) <= 5
    assert any(a["done"] for a in acts if a["follow_up_date"])
    assert all(a["occurred_at"] <= now.isoformat() for a in acts)
    assert all(sum(x is None for x in (a["contact_id"], a["deal_id"])) == 1 for a in acts)


def test_consistency(now):
    rows = seed.build(now)
    contacts = {c["id"]: c for c in rows["contact"]}
    history: dict[int, list] = {}
    for ch in sorted(rows["deal_stage_change"], key=lambda x: x["changed_at"]):
        history.setdefault(ch["deal_id"], []).append(ch)
    for d in rows["deal"]:
        h = history[d["id"]]
        assert h[0]["from_stage"] is None
        assert h[-1]["to_stage"] == d["stage"]
        assert all(a["to_stage"] == b["from_stage"] for a, b in zip(h, h[1:]))
        assert all(ch["changed_at"] <= now.isoformat() for ch in h)
        if d["stage"] == "lost":
            assert rules.furthest_open_stage(ch["to_stage"] for ch in h) is not None
        if d["main_contact_id"]:
            assert contacts[d["main_contact_id"]]["organization_id"] == d["organization_id"]


def test_same_output_for_same_today_and_dates_move(now):
    assert seed.build(now) == seed.build(now)
    later = seed.build(now + timedelta(days=40))
    first = seed.build(now)
    assert [d["name"] for d in later["deal"]] == [d["name"] for d in first["deal"]]
    shifted = [
        (date.fromisoformat(b["close_date"]) - date.fromisoformat(a["close_date"])).days
        for a, b in zip(first["deal"], later["deal"])
    ]
    assert set(shifted) == {40}


def _count(path, table):
    engine = make_engine(path)
    with engine.connect() as conn:
        n = conn.execute(select(func.count()).select_from(table)).scalar_one()
    engine.dispose()
    return n


# R-GEN-2
def test_first_start_seeds_a_new_database_only(tmp_path):
    clock.freeze(DATES[0])
    path = tmp_path / "sub" / "new.db"
    with TestClient(create_app(path)) as c:
        assert len(c.get("/api/organizations").json()) == 15
        c.post("/api/organizations", json={"name": "Added by hand"})
    with TestClient(create_app(path)) as c:  # restart: not reseeded
        assert len(c.get("/api/organizations").json()) == 16
    clock.freeze(None)


def test_existing_empty_database_is_not_seeded(tmp_path):
    path = tmp_path / "empty.db"
    create_tables(make_engine(path))
    with TestClient(create_app(path)) as c:
        assert c.get("/api/organizations").json() == []


# R-GEN-3
def test_reset_replaces_all_data(tmp_path, monkeypatch):
    clock.freeze(DATES[0])
    path = tmp_path / "r.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    with TestClient(create_app(path)) as c:
        org_id = c.get("/api/organizations").json()[0]["id"]
        c.delete(f"/api/organizations/{org_id}")
        c.post("/api/contacts", json={"name": "Extra"})
    seed.main(["--reset"])
    assert _count(path, organization) == 15
    assert _count(path, contact) == 40
    clock.freeze(None)


def test_perf_mode(tmp_path):
    clock.freeze(DATES[0])
    engine = make_engine(tmp_path / "p.db")
    seed.reset(engine, perf=300)
    with engine.connect() as conn:
        assert conn.execute(select(func.count()).select_from(contact)).scalar_one() == 300
    engine.dispose()


def test_command_needs_reset_flag():
    with pytest.raises(SystemExit):
        seed.main([])
