from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import Connection

from .. import clock
from ..db import activity, contact, deal
from ..deps import field_error, get_conn, iso, not_found
from ..queries import count, get_activity
from ..schemas import ActivityCreate, ActivityUpdate

router = APIRouter(prefix="/activities", tags=["activities"])


def _get(conn: Connection, activity_id: int) -> dict:
    a = get_activity(conn, activity_id)
    if a is None:
        raise not_found("Activity")
    return a


@router.post("", status_code=201)
def create_activity(body: ActivityCreate, conn: Connection = Depends(get_conn)):
    if body.contact_id is not None and not count(conn, contact, contact.c.id == body.contact_id):
        raise field_error("contact_id", "That contact doesn't exist")
    if body.deal_id is not None and not count(conn, deal, deal.c.id == body.deal_id):
        raise field_error("deal_id", "That deal doesn't exist")
    now = clock.stamp()
    occurred = body.occurred_at.isoformat() if body.occurred_at else now
    new_id = conn.execute(
        activity.insert().values(
            type=body.type,
            contact_id=body.contact_id,
            deal_id=body.deal_id,
            description=body.description,
            occurred_at=occurred,
            follow_up_date=iso(body.follow_up_date),
            done=body.done,
            created_at=now,
            updated_at=now,
        )
    ).inserted_primary_key[0]
    return _get(conn, new_id)


@router.get("/{activity_id}")
def read_activity(activity_id: int, conn: Connection = Depends(get_conn)):
    return _get(conn, activity_id)


@router.patch("/{activity_id}")
def update_activity(activity_id: int, body: ActivityUpdate, conn: Connection = Depends(get_conn)):
    _get(conn, activity_id)
    sent = body.model_dump(exclude_unset=True)
    if "occurred_at" in sent:
        sent["occurred_at"] = sent["occurred_at"].isoformat()
    if "follow_up_date" in sent:
        sent["follow_up_date"] = iso(sent["follow_up_date"])
    conn.execute(activity.update().where(activity.c.id == activity_id).values(**sent, updated_at=clock.stamp()))
    return _get(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Connection = Depends(get_conn)):
    _get(conn, activity_id)
    conn.execute(activity.delete().where(activity.c.id == activity_id))
