"""Sample data (spec section 5), with every date worked out from today (C14).

    uv run python -m backend.app.seed --reset          # npm run seed
    uv run python -m backend.app.seed --reset --perf 3000

The same "today" always gives the same data: names, values and links come from a
fixed random seed, and dates are offsets from today.
"""

from __future__ import annotations

import argparse
import random
from datetime import date, datetime, time, timedelta
from typing import Any

from sqlalchemy import Connection, Engine, delete

from . import clock, rules
from .db import activity, contact, create_tables, deal, deal_stage_change, make_engine, metadata, organization

SEED = 20261206

ORGANIZATIONS = [
    ("Northwind Logistics", "Logistics", "northwind-logistics.example"),
    ("Copperline Software", "Software", "copperline.example"),
    ("Harbor Health", "Healthcare", "harborhealth.example"),
    ("Bramble Retail", "Retail", "brambleretail.example"),
    ("Vantage Capital", "Finance", "vantagecapital.example"),
    ("Ironclad Manufacturing", "Manufacturing", "ironclad-mfg.example"),
    ("Larkspur Hotels", "Hospitality", "larkspurhotels.example"),
    ("Bluewater Freight", "Logistics", "bluewaterfreight.example"),
    ("Meridian Clinics", "Healthcare", "meridianclinics.example"),
    ("Tallgrass Analytics", "Software", "tallgrass.example"),
    ("Kestrel Foods", "Retail", "kestrelfoods.example"),
    ("Summit Credit Union", "Finance", "summitcu.example"),
    ("Granite Works", "Manufacturing", "graniteworks.example"),
    ("Juniper Resorts", "Hospitality", "juniperresorts.example"),
    ("Pinecrest Pharmacy", "Healthcare", "pinecrestrx.example"),
]

ORG_NOTES = [
    "Prefers quarterly reviews.",
    "Procurement runs through head office.",
    "Budget cycle starts in January.",
    None,
    "Referred by an existing customer.",
]

FIRST = ["Dana", "Priya", "Tom", "Maya", "Luis", "Grace", "Omar", "Hannah", "Kenji", "Sofia", "Ben", "Aisha",
         "Marcus", "Elena", "Ravi", "Chloe", "Daniel", "Nora", "Felix", "Leah", "Samir", "Ivy", "Owen", "Zara",
         "Theo", "Mira", "Jonah", "Lucia", "Ethan", "Amara", "Caleb", "Yuki", "Noah", "Freya", "Adam", "Rosa",
         "Victor", "Imani", "Paul", "Tessa"]
LAST = ["Ortiz", "Raman", "Becker", "Lindqvist", "Moreno", "Okafor", "Haddad", "Schmidt", "Tanaka", "Rossi",
        "Clarke", "Bello", "Reid", "Petrova", "Iyer", "Dubois", "Walsh", "Nyberg", "Brandt", "Cohen", "Farah",
        "Chen", "Hughes", "Malik", "Varga", "Sato", "Price", "Alvarez", "Novak", "Mensah", "Ford", "Kimura",
        "Silva", "Holm", "Baker", "Navarro", "Lund", "Ward", "Keane", "Doyle"]
TITLES = ["Head of Operations", "CFO", "IT Director", "Procurement Manager", "Operations Manager", "COO",
          "VP Sales", "Office Manager", "CTO", "Finance Director", "Store Operations Lead", "General Manager"]

# (name, organization index, stage, value in dollars, close offset in days, hand-set probability, furthest stage if lost)
DEALS: list[tuple[str, int, str, int, int, int | None, str | None]] = [
    # Won, spread over the last 12 months (offset is days before today, by close date).
    ("Support plan 2027", 4, "won", 22_600, 0, None, None),
    ("Kiosk hardware", 3, "won", 12_500, -25, None, None),
    ("Analytics add-on", 1, "won", 47_300, -48, None, None),
    ("Onboarding package", 6, "won", 9_800, -75, None, None),
    ("Route planning", 7, "won", 64_000, -110, None, None),
    ("Telehealth pilot", 8, "won", 38_500, -150, None, None),
    ("Card terminal refresh", 10, "won", 18_200, -190, None, None),
    ("Member portal", 11, "won", 96_000, -235, None, None),
    ("Quality sensors", 12, "won", 54_000, -280, None, None),
    ("Spa booking", 13, "won", 7_400, -320, None, None),
    # Lost.
    ("Security audit", 2, "lost", 34_000, -45, None, "proposal"),
    ("Signage network", 3, "lost", 22_000, -68, None, "qualified"),
    ("Payroll module", 5, "lost", 40_000, -114, None, "negotiation"),
    ("Dispensing robots", 14, "lost", 180_000, -200, None, "new"),
    # Open: four running late (negative offset), the rest due in the months ahead.
    ("Patient portal", 2, "qualified", 42_500, -4, None, None),
    ("Cloud migration", 1, "proposal", 64_000, -8, None, None),
    ("Cold-chain monitoring", 0, "negotiation", 48_300, -6, 80, None),
    ("Loyalty app", 3, "qualified", 36_000, -15, None, None),
    ("Warehouse scanners rollout", 0, "new", 24_000, 68, None, None),
    ("Clinic scheduling suite", 8, "new", 38_000, 87, None, None),
    ("POS refresh, 12 stores", 10, "new", 31_000, 104, None, None),
    ("Data platform pilot", 9, "new", 18_500, 55, None, None),
    ("Fleet tracking", 7, "qualified", 54_000, 40, None, None),
    ("Compliance reporting", 11, "qualified", 31_000, 47, 30, None),
    ("ERP integration", 5, "proposal", 88_000, 34, None, None),
    ("Inventory analytics", 4, "proposal", 46_000, 13, None, None),
    ("Staff rostering", 6, "proposal", 28_000, 52, None, None),
    ("Enterprise licence renewal", 1, "negotiation", 96_000, 12, None, None),
    ("Lab results integration", 14, "negotiation", 27_500, 16, None, None),
    ("Guest Wi-Fi upgrade", 13, "new", 2_000, 83, None, None),
]

NOTES = [
    "Budget confirmed for next quarter",
    "Asked for references from a similar customer",
    "Shared the implementation timeline",
    "Legal is reviewing the contract",
    "Decision maker is back from leave next week",
    "Wants a phased rollout",
]
CALLS = [
    "Discovery call about current tools",
    "Walked through pricing options",
    "Call with the finance team",
    "Checked in after the demo",
    "Agreed next steps and owners",
]
EMAILS = [
    "Sent proposal with revised pricing",
    "Sent case study and references",
    "Followed up on open questions",
    "Shared the security questionnaire",
    "Sent meeting notes",
]
FOLLOW_UPS = [
    "Send revised quote",
    "Chase signed order form",
    "Check budget sign-off",
    "Demo for the finance team",
    "Send retail case study",
    "Book onsite workshop",
    "Confirm rollout dates",
    "Call about renewal terms",
    "Share pilot results",
    "Introduce support lead",
]


class _Clock:
    """Turns day offsets into dates and times, never later than now."""

    def __init__(self, now: datetime):
        self.now = now.replace(microsecond=0)
        self.today = self.now.date()

    def day(self, offset: int) -> date:
        return self.today + timedelta(days=offset)

    def at(self, offset: int, hour: int, minute: int = 0) -> str:
        t = datetime.combine(self.day(offset), time(hour, minute))
        if t > self.now:
            t = self.now - timedelta(minutes=1)
        return t.isoformat()


def _history(rng: random.Random, stage: str, furthest: str | None) -> list[str]:
    """Stage path for a deal, consistent with its current stage."""
    if stage in rules.OPEN_STAGES:
        top = rules.OPEN_STAGES.index(stage)
        path = list(rules.OPEN_STAGES[: top + 1])
    elif stage == "won":
        path = list(rules.OPEN_STAGES)
        if rng.random() < 0.3:
            path.remove("qualified")  # some skipped a step
        path.append("won")
    else:
        top = rules.OPEN_STAGES.index(furthest or "new")
        path = list(rules.OPEN_STAGES[: top + 1]) + ["lost"]
    return path


def build(now: datetime) -> dict[str, list[dict[str, Any]]]:
    """All sample rows, as plain dicts with ids, for the given "now"."""
    rng = random.Random(SEED)
    c = _Clock(now)
    stamp = c.at(-120, 9)

    orgs = [
        {"id": i + 1, "name": n, "industry": ind, "website": web, "notes": ORG_NOTES[i % len(ORG_NOTES)],
         "created_at": stamp, "updated_at": stamp}
        for i, (n, ind, web) in enumerate(ORGANIZATIONS)
    ]

    statuses = ["lead"] * 15 + ["qualified"] * 12 + ["customer"] * 13
    rng.shuffle(statuses)
    contacts = []
    for i in range(40):
        org_id = None if i >= 36 else (i % 15) + 1  # four with no organization
        first, last = FIRST[i], LAST[i]
        org_domain = ORGANIZATIONS[org_id - 1][2] if org_id else "gmail.example"
        contacts.append({
            "id": i + 1,
            "name": f"{first} {last}",
            "email": f"{first.lower()}.{last.lower()}@{org_domain}",
            "phone": f"+1 555 {rng.randint(100, 999)} {rng.randint(1000, 9999)}",
            "job_title": rng.choice(TITLES),
            "organization_id": org_id,
            "status": statuses[i],
            "created_at": stamp,
            "updated_at": stamp,
        })
    by_org: dict[int, list[int]] = {}
    for ct in contacts:
        if ct["organization_id"]:
            by_org.setdefault(ct["organization_id"], []).append(ct["id"])

    deals, changes = [], []
    lifespans: dict[int, tuple[int, int]] = {}
    positions: dict[str, int] = {}
    for i, (name, org_index, stage, dollars, offset, prob, furthest) in enumerate(DEALS):
        deal_id = i + 1
        org_id = org_index + 1
        path = _history(rng, stage, furthest)
        # Stage changes from creation up to the last one, all in the past.
        last_day = offset if stage in rules.CLOSED_STAGES else -rng.randint(1, 12)
        first_day = last_day - rng.randint(20, 60)
        span = last_day - first_day
        prev = None
        for k, s in enumerate(path):
            day = first_day + (span * k) // max(1, len(path) - 1)
            changes.append({
                "deal_id": deal_id, "from_stage": prev, "to_stage": s,
                "changed_at": c.at(day, 9 + (k * 2) % 8, rng.randint(0, 59)),
            })
            prev = s
        lifespans[deal_id] = (first_day, last_day)
        positions[stage] = positions.get(stage, 0) + 1
        created = c.at(first_day, 9)
        deals.append({
            "id": deal_id,
            "name": name,
            "organization_id": org_id,
            "main_contact_id": rng.choice(by_org[org_id]),
            "stage": stage,
            "value": dollars * 100,
            "probability": prob if prob is not None else rules.USUAL_PROBABILITY[stage],
            "close_date": c.day(offset).isoformat(),
            "position": positions[stage] * rules.POSITION_STEP,
            "created_at": created,
            "updated_at": created,
        })

    acts: list[dict[str, Any]] = []

    def add(kind: str, desc: str, days_ago: int, *, contact_id=None, deal_id=None, follow=None, done=False):
        at = c.at(-days_ago, 9 + len(acts) % 8, (len(acts) * 7) % 60)
        acts.append({
            "type": kind, "contact_id": contact_id, "deal_id": deal_id, "description": desc,
            "occurred_at": at, "follow_up_date": follow.isoformat() if follow else None, "done": done,
            "created_at": at, "updated_at": at,
        })

    pools = {"note": NOTES, "call": CALLS, "email": EMAILS}
    # Two activities on each deal (60), one on each of 14 contacts (74).
    for d in deals:
        first_day, last_day = lifespans[d["id"]]
        for _ in range(2):
            kind = rng.choice(["note", "call", "email"])
            ago = rng.randint(max(1, -last_day), max(1, -first_day))  # while the deal was alive
            add(kind, rng.choice(pools[kind]), ago, deal_id=d["id"])
    for ct in rng.sample(contacts, 14):
        kind = rng.choice(["note", "call", "email"])
        add(kind, rng.choice(pools[kind]), rng.randint(2, 80), contact_id=ct["id"])
    # Follow-ups: 6 coming up in the next 14 days, 4 overdue, 3 done.
    open_deals = [d for d in deals if d["stage"] in rules.OPEN_STAGES]
    plan = [(+1, False), (+2, False), (+4, False), (+7, False), (+9, False), (+13, False),
            (-1, False), (-3, False), (-5, False), (-9, False), (-6, True), (-12, True), (-20, True)]
    for k, (offset, done) in enumerate(plan):
        kind = ["call", "email", "call", "note"][k % 4]
        follow = c.day(offset)
        ago = max(1, -offset + rng.randint(2, 6)) if offset < 0 else rng.randint(1, 5)
        if k % 3 == 2:
            add(kind, FOLLOW_UPS[k % len(FOLLOW_UPS)], ago, contact_id=rng.choice(contacts)["id"], follow=follow, done=done)
        else:
            add(kind, FOLLOW_UPS[k % len(FOLLOW_UPS)], ago, deal_id=open_deals[k % len(open_deals)]["id"], follow=follow, done=done)
    return {"organization": orgs, "contact": contacts, "deal": deals, "deal_stage_change": changes, "activity": acts}


def build_perf(now: datetime, n: int) -> dict[str, list[dict[str, Any]]]:
    """n records of each kind, for the performance test (R-GEN-6)."""
    rng = random.Random(SEED + n)
    c = _Clock(now)
    stamp = c.at(-30, 9)
    inds = sorted({o[1] for o in ORGANIZATIONS})
    orgs = [{"id": i + 1, "name": f"{rng.choice(LAST)} {rng.choice(['Group', 'Partners', 'Labs', 'Systems', 'Co'])} {i + 1}",
             "industry": rng.choice(inds), "website": f"org{i + 1}.example", "notes": None,
             "created_at": stamp, "updated_at": stamp} for i in range(n)]
    contacts = [{"id": i + 1, "name": f"{rng.choice(FIRST)} {rng.choice(LAST)} {i + 1}", "email": f"person{i + 1}@org.example",
                 "phone": None, "job_title": rng.choice(TITLES), "organization_id": i % n + 1,
                 "status": rng.choice(["lead", "qualified", "customer"]), "created_at": stamp, "updated_at": stamp}
                for i in range(n)]
    deals, changes, positions = [], [], {}
    for i in range(n):
        stage = rng.choice(rules.STAGES)
        positions[stage] = positions.get(stage, 0) + 1
        offset = rng.randint(-300, 120) if stage in rules.OPEN_STAGES else -rng.randint(0, 330)
        deals.append({"id": i + 1, "name": f"Deal {i + 1}", "organization_id": i % n + 1, "main_contact_id": i % n + 1,
                      "stage": stage, "value": rng.randint(20, 1800) * 100_00, "probability": rules.USUAL_PROBABILITY[stage],
                      "close_date": c.day(offset).isoformat(), "position": positions[stage] * rules.POSITION_STEP,
                      "created_at": stamp, "updated_at": stamp})
        changes.append({"deal_id": i + 1, "from_stage": None, "to_stage": stage, "changed_at": stamp})
    acts = [{"type": rng.choice(["note", "call", "email"]), "contact_id": (i % n + 1) if i % 2 else None,
             "deal_id": None if i % 2 else i % n + 1, "description": rng.choice(NOTES + CALLS + EMAILS),
             "occurred_at": c.at(-rng.randint(1, 200), 10), "follow_up_date": c.day(rng.randint(-10, 30)).isoformat() if i % 10 == 0 else None,
             "done": False, "created_at": stamp, "updated_at": stamp} for i in range(n)]
    return {"organization": orgs, "contact": contacts, "deal": deals, "deal_stage_change": changes, "activity": acts}


def load(conn: Connection, rows: dict[str, list[dict[str, Any]]]) -> None:
    for table in (organization, contact, deal, deal_stage_change, activity):
        if rows[table.name]:
            conn.execute(table.insert(), rows[table.name])


def clear(conn: Connection) -> None:
    for table in reversed(metadata.sorted_tables):
        conn.execute(delete(table))


def reset(engine: Engine, *, perf: int | None = None) -> None:
    """Delete all data and load the sample data (R-GEN-3)."""
    create_tables(engine)
    now = clock.now()
    rows = build_perf(now, perf) if perf else build(now)
    with engine.begin() as conn:
        clear(conn)
        load(conn, rows)


def seed_if_new(engine: Engine) -> None:
    """Called on first start when the database file didn't exist (R-GEN-2)."""
    reset(engine)


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Reset Accountable's data to the sample data.")
    parser.add_argument("--reset", action="store_true", help="delete all data and load the sample data")
    parser.add_argument("--perf", type=int, metavar="N", help="load N records of each kind instead")
    args = parser.parse_args(argv)
    if not args.reset:
        parser.error("nothing to do: pass --reset to replace all data with the sample data")
    engine = make_engine()
    reset(engine, perf=args.perf)
    engine.dispose()
    what = f"{args.perf} records of each kind" if args.perf else "the sample data"
    print(f"Accountable's data was reset to {what}.")


if __name__ == "__main__":
    main()
