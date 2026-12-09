"""Shared SQLAlchemy Core queries: deal rows with names, timelines."""

from __future__ import annotations

from datetime import date
from typing import Any

from sqlalchemy import Connection, Select, func, select

from . import rules
from .db import activity, contact, deal, deal_stage_change, organization
from .deps import parse_date

main_contact = contact.alias("main_contact")


def deal_select() -> Select:
    return select(
        deal,
        organization.c.name.label("organization_name"),
        main_contact.c.name.label("main_contact_name"),
    ).select_from(
        deal.outerjoin(organization, deal.c.organization_id == organization.c.id).outerjoin(
            main_contact, deal.c.main_contact_id == main_contact.c.id
        )
    )


def deal_out(row: Any, today: date) -> dict[str, Any]:
    d = dict(row._mapping)
    close = parse_date(d["close_date"])
    d["expected_revenue"] = rules.expected_revenue(d["value"], d["probability"])
    d["is_late"] = rules.is_late(d["stage"], close, today)
    return d


def get_deal(conn: Connection, deal_id: int, today: date) -> dict[str, Any] | None:
    row = conn.execute(deal_select().where(deal.c.id == deal_id)).first()
    return deal_out(row, today) if row else None


def stage_change_text(from_stage: str | None, to_stage: str) -> str:
    to = rules.STAGE_LABELS[to_stage]
    if from_stage is None:
        return f"Created at {to}"
    return f"Moved from {rules.STAGE_LABELS[from_stage]} to {to}"


def _activity_select() -> Select:
    a_contact = contact.alias("a_contact")
    a_deal = deal.alias("a_deal")
    a_org = organization.alias("a_org")
    return select(
        activity,
        a_contact.c.name.label("contact_name"),
        a_deal.c.name.label("deal_name"),
        a_org.c.name.label("organization_name"),
    ).select_from(
        activity.outerjoin(a_contact, activity.c.contact_id == a_contact.c.id)
        .outerjoin(a_deal, activity.c.deal_id == a_deal.c.id)
        .outerjoin(
            a_org,
            a_org.c.id == func.coalesce(a_deal.c.organization_id, a_contact.c.organization_id),
        )
    )


def activity_out(row: Any) -> dict[str, Any]:
    d = dict(row._mapping)
    return {
        "kind": "activity",
        "id": d["id"],
        "type": d["type"],
        "description": d["description"],
        "at": d["occurred_at"],
        "follow_up_date": d["follow_up_date"],
        "done": bool(d["done"]),
        "contact_id": d["contact_id"],
        "contact_name": d["contact_name"],
        "deal_id": d["deal_id"],
        "deal_name": d["deal_name"],
        "organization_name": d["organization_name"],
        "from_stage": None,
        "to_stage": None,
    }


def get_activity(conn: Connection, activity_id: int) -> dict[str, Any] | None:
    row = conn.execute(_activity_select().where(activity.c.id == activity_id)).first()
    return activity_out(row) if row else None


def _stage_change_select() -> Select:
    s_deal = deal.alias("s_deal")
    s_org = organization.alias("s_org")
    return select(
        deal_stage_change,
        s_deal.c.name.label("deal_name"),
        s_org.c.name.label("organization_name"),
    ).select_from(
        deal_stage_change.join(s_deal, deal_stage_change.c.deal_id == s_deal.c.id).outerjoin(
            s_org, s_deal.c.organization_id == s_org.c.id
        )
    )


def stage_change_out(row: Any) -> dict[str, Any]:
    d = dict(row._mapping)
    return {
        "kind": "stage_change",
        "id": d["id"],
        "type": "stage_change",
        "description": stage_change_text(d["from_stage"], d["to_stage"]),
        "at": d["changed_at"],
        "follow_up_date": None,
        "done": False,
        "contact_id": None,
        "contact_name": None,
        "deal_id": d["deal_id"],
        "deal_name": d["deal_name"],
        "organization_name": d["organization_name"],
        "from_stage": d["from_stage"],
        "to_stage": d["to_stage"],
    }


def _newest_first(entries: list[dict[str, Any]]) -> list[dict[str, Any]]:
    # Same second: activities after stage changes, then by id, all newest first.
    return sorted(entries, key=lambda e: (e["at"], e["kind"] == "activity", e["id"]), reverse=True)


def deal_timeline(conn: Connection, deal_id: int) -> list[dict[str, Any]]:
    acts = conn.execute(_activity_select().where(activity.c.deal_id == deal_id))
    changes = conn.execute(_stage_change_select().where(deal_stage_change.c.deal_id == deal_id))
    return _newest_first([activity_out(r) for r in acts] + [stage_change_out(r) for r in changes])


def contact_timeline(conn: Connection, contact_id: int) -> list[dict[str, Any]]:
    """C9: the contact's own activities, plus activities and stage changes of deals
    where they are the main contact now."""
    their_deals = select(deal.c.id).where(deal.c.main_contact_id == contact_id).scalar_subquery()
    acts = conn.execute(
        _activity_select().where((activity.c.contact_id == contact_id) | activity.c.deal_id.in_(their_deals))
    )
    changes = conn.execute(_stage_change_select().where(deal_stage_change.c.deal_id.in_(their_deals)))
    return _newest_first([activity_out(r) for r in acts] + [stage_change_out(r) for r in changes])


def recent(conn: Connection, limit: int = 15) -> list[dict[str, Any]]:
    acts = conn.execute(
        _activity_select().order_by(activity.c.occurred_at.desc(), activity.c.id.desc()).limit(limit)
    )
    changes = conn.execute(
        _stage_change_select()
        .order_by(deal_stage_change.c.changed_at.desc(), deal_stage_change.c.id.desc())
        .limit(limit)
    )
    return _newest_first([activity_out(r) for r in acts] + [stage_change_out(r) for r in changes])[:limit]


def follow_ups(conn: Connection, *, before: date | None = None, start: date | None = None, end: date | None = None):
    q = _activity_select().where(activity.c.follow_up_date.is_not(None), activity.c.done.is_(False))
    if before is not None:
        q = q.where(activity.c.follow_up_date < before.isoformat())
    if start is not None:
        q = q.where(activity.c.follow_up_date >= start.isoformat())
    if end is not None:
        q = q.where(activity.c.follow_up_date <= end.isoformat())
    q = q.order_by(activity.c.follow_up_date, activity.c.id)
    return [activity_out(r) for r in conn.execute(q)]


def bottom_position(conn: Connection, stage: str, exclude_id: int | None = None) -> float:
    q = select(func.max(deal.c.position)).where(deal.c.stage == stage)
    if exclude_id is not None:
        q = q.where(deal.c.id != exclude_id)
    top = conn.execute(q).scalar()
    return (top or 0.0) + rules.POSITION_STEP


def count(conn: Connection, table, *where) -> int:
    return conn.execute(select(func.count()).select_from(table).where(*where)).scalar_one()

