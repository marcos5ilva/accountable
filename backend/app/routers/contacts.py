from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, select

from .. import clock
from ..db import activity, contact, deal, organization
from ..deps import field_error, get_conn, not_found
from ..queries import contact_timeline, count
from ..schemas import ContactCreate, ContactUpdate

router = APIRouter(prefix="/contacts", tags=["contacts"])


def _select():
    return select(contact, organization.c.name.label("organization_name")).select_from(
        contact.outerjoin(organization, contact.c.organization_id == organization.c.id)
    )


def _get(conn: Connection, contact_id: int) -> dict[str, Any]:
    row = conn.execute(_select().where(contact.c.id == contact_id)).first()
    if not row:
        raise not_found("Contact")
    return dict(row._mapping)


def _check_org(conn: Connection, org_id: int | None) -> None:
    if org_id is not None and not count(conn, organization, organization.c.id == org_id):
        raise field_error("organization_id", "That organization doesn't exist")


@router.get("")
def list_contacts(conn: Connection = Depends(get_conn)):
    return [dict(r._mapping) for r in conn.execute(_select().order_by(contact.c.name, contact.c.id))]


@router.post("", status_code=201)
def create_contact(body: ContactCreate, conn: Connection = Depends(get_conn)):
    _check_org(conn, body.organization_id)
    now = clock.stamp()
    new_id = conn.execute(
        contact.insert().values(**body.model_dump(), created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    return _get(conn, new_id)


@router.get("/{contact_id}")
def get_contact(contact_id: int, conn: Connection = Depends(get_conn)):
    return _get(conn, contact_id)


@router.patch("/{contact_id}")
def update_contact(contact_id: int, body: ContactUpdate, conn: Connection = Depends(get_conn)):
    current = _get(conn, contact_id)
    changes = body.model_dump(exclude_unset=True)
    cleared = 0
    if "organization_id" in changes and changes["organization_id"] != current["organization_id"]:
        _check_org(conn, changes["organization_id"])
        # C6: no longer main contact on deals of other organizations.
        new_org = changes["organization_id"]
        mismatch = deal.c.organization_id.is_distinct_from(new_org)
        cleared = conn.execute(
            deal.update()
            .where(deal.c.main_contact_id == contact_id, mismatch)
            .values(main_contact_id=None, updated_at=clock.stamp())
        ).rowcount
    conn.execute(contact.update().where(contact.c.id == contact_id).values(**changes, updated_at=clock.stamp()))
    return {**_get(conn, contact_id), "cleared_deals": cleared}


@router.get("/{contact_id}/delete-impact")
def contact_delete_impact(contact_id: int, conn: Connection = Depends(get_conn)):
    _get(conn, contact_id)
    return {
        "activities": count(conn, activity, activity.c.contact_id == contact_id),
        "deals": count(conn, deal, deal.c.main_contact_id == contact_id),
    }


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Connection = Depends(get_conn)):
    """R-DEL-2: activities deleted (cascade); deals kept with no main contact (set null)."""
    _get(conn, contact_id)
    conn.execute(contact.delete().where(contact.c.id == contact_id))


@router.get("/{contact_id}/timeline")
def get_contact_timeline(contact_id: int, conn: Connection = Depends(get_conn)):
    _get(conn, contact_id)
    return contact_timeline(conn, contact_id)
