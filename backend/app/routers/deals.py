from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, select

from .. import clock, rules
from ..db import activity, contact, deal, deal_stage_change, organization
from ..deps import field_error, get_conn, iso, not_found, parse_date
from ..queries import bottom_position, count, deal_out, deal_select, deal_timeline, get_deal
from ..schemas import DealCreate, DealUpdate

router = APIRouter(prefix="/deals", tags=["deals"])


def _get(conn: Connection, deal_id: int) -> dict:
    d = get_deal(conn, deal_id, clock.today())
    if d is None:
        raise not_found("Deal")
    return d


def check_main_contact(conn: Connection, org_id: int | None, contact_id: int | None) -> None:
    """C6: the main contact must belong to the deal's organization (both may be none)."""
    if org_id is not None and not count(conn, organization, organization.c.id == org_id):
        raise field_error("organization_id", "That organization doesn't exist")
    if contact_id is None:
        return
    row = conn.execute(select(contact.c.organization_id).where(contact.c.id == contact_id)).first()
    if row is None:
        raise field_error("main_contact_id", "That contact doesn't exist")
    if row.organization_id != org_id:
        msg = (
            "The main contact must belong to the deal's organization"
            if org_id is not None
            else "A deal with no organization needs a main contact with no organization"
        )
        raise field_error("main_contact_id", msg)


def record_stage_change(conn: Connection, deal_id: int, from_stage: str | None, to_stage: str) -> None:
    conn.execute(
        deal_stage_change.insert().values(
            deal_id=deal_id, from_stage=from_stage, to_stage=to_stage, changed_at=clock.stamp()
        )
    )


@router.get("")
def list_deals(conn: Connection = Depends(get_conn)):
    today = clock.today()
    rows = conn.execute(deal_select().order_by(deal.c.stage, deal.c.position, deal.c.id))
    return [deal_out(r, today) for r in rows]


@router.post("", status_code=201)
def create_deal(body: DealCreate, conn: Connection = Depends(get_conn)):
    check_main_contact(conn, body.organization_id, body.main_contact_id)
    stage = body.stage
    probability = body.probability if body.probability is not None else rules.usual_probability(stage)
    close_date = body.close_date
    if stage in rules.CLOSED_STAGES and close_date is None:
        close_date = clock.today()
    now = clock.stamp()
    new_id = conn.execute(
        deal.insert().values(
            name=body.name,
            organization_id=body.organization_id,
            main_contact_id=body.main_contact_id,
            stage=stage,
            value=body.value,
            probability=probability,
            close_date=iso(close_date),
            position=bottom_position(conn, stage),
            created_at=now,
            updated_at=now,
        )
    ).inserted_primary_key[0]
    record_stage_change(conn, new_id, None, stage)
    return _get(conn, new_id)


@router.get("/{deal_id}")
def get_deal_route(deal_id: int, conn: Connection = Depends(get_conn)):
    return _get(conn, deal_id)


@router.patch("/{deal_id}")
def update_deal(deal_id: int, body: DealUpdate, conn: Connection = Depends(get_conn)):
    current = _get(conn, deal_id)
    sent = body.model_dump(exclude_unset=True)

    org_id = sent.get("organization_id", current["organization_id"])
    if "main_contact_id" in sent:
        contact_id = sent["main_contact_id"]
    else:
        contact_id = current["main_contact_id"]
        if "organization_id" in sent and contact_id is not None:
            # C6: changing the organization clears a main contact who no longer matches.
            row = conn.execute(select(contact.c.organization_id).where(contact.c.id == contact_id)).first()
            if row is None or row.organization_id != org_id:
                contact_id = None
    check_main_contact(conn, org_id, contact_id)

    outcome = rules.apply_changes(
        stored_stage=current["stage"],
        stored_probability=current["probability"],
        stored_close_date=parse_date(current["close_date"]),
        today=clock.today(),
        new_stage=sent.get("stage"),
        new_probability=sent.get("probability"),
        new_close_date=sent["close_date"] if "close_date" in sent else rules.UNSET,
    )
    values = {
        **{k: sent[k] for k in ("name", "value") if k in sent},
        "organization_id": org_id,
        "main_contact_id": contact_id,
        "stage": outcome.stage,
        "probability": outcome.probability,
        "close_date": iso(outcome.close_date),
        "updated_at": clock.stamp(),
    }
    if outcome.stage_changed:
        values["position"] = bottom_position(conn, outcome.stage, exclude_id=deal_id)
        record_stage_change(conn, deal_id, current["stage"], outcome.stage)
    conn.execute(deal.update().where(deal.c.id == deal_id).values(**values))
    return _get(conn, deal_id)


@router.get("/{deal_id}/delete-impact")
def deal_delete_impact(deal_id: int, conn: Connection = Depends(get_conn)):
    _get(conn, deal_id)
    return {"activities": count(conn, activity, activity.c.deal_id == deal_id)}


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Connection = Depends(get_conn)):
    """R-DEL-3: activities and stage-change entries go with it (cascade)."""
    _get(conn, deal_id)
    conn.execute(deal.delete().where(deal.c.id == deal_id))


@router.get("/{deal_id}/timeline")
def get_deal_timeline(deal_id: int, conn: Connection = Depends(get_conn)):
    _get(conn, deal_id)
    return deal_timeline(conn, deal_id)
