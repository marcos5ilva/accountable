from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, func, select

from .. import clock, rules
from ..db import contact, deal, organization
from ..deps import get_conn, not_found
from ..queries import count
from ..schemas import OrganizationCreate, OrganizationUpdate

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _list_select():
    contacts = (
        select(contact.c.organization_id, func.count().label("n"))
        .where(contact.c.organization_id.is_not(None))
        .group_by(contact.c.organization_id)
        .subquery()
    )
    open_deals = (
        select(
            deal.c.organization_id,
            func.count().label("n"),
            func.sum(deal.c.value).label("value"),
        )
        .where(deal.c.organization_id.is_not(None), deal.c.stage.in_(rules.OPEN_STAGES))
        .group_by(deal.c.organization_id)
        .subquery()
    )
    return select(
        organization,
        func.coalesce(contacts.c.n, 0).label("contact_count"),
        func.coalesce(open_deals.c.n, 0).label("open_deal_count"),
        func.coalesce(open_deals.c.value, 0).label("open_value"),
    ).select_from(
        organization.outerjoin(contacts, contacts.c.organization_id == organization.c.id).outerjoin(
            open_deals, open_deals.c.organization_id == organization.c.id
        )
    )


def _get(conn: Connection, org_id: int) -> dict[str, Any]:
    row = conn.execute(_list_select().where(organization.c.id == org_id)).first()
    if not row:
        raise not_found("Organization")
    return dict(row._mapping)


@router.get("")
def list_organizations(conn: Connection = Depends(get_conn)):
    rows = conn.execute(_list_select().order_by(organization.c.name, organization.c.id))
    return [dict(r._mapping) for r in rows]


@router.post("", status_code=201)
def create_organization(body: OrganizationCreate, conn: Connection = Depends(get_conn)):
    now = clock.stamp()
    new_id = conn.execute(
        organization.insert().values(**body.model_dump(), created_at=now, updated_at=now)
    ).inserted_primary_key[0]
    return _get(conn, new_id)


@router.get("/{org_id}")
def get_organization(org_id: int, conn: Connection = Depends(get_conn)):
    return _get(conn, org_id)


@router.patch("/{org_id}")
def update_organization(org_id: int, body: OrganizationUpdate, conn: Connection = Depends(get_conn)):
    _get(conn, org_id)
    changes = body.model_dump(exclude_unset=True)
    conn.execute(
        organization.update().where(organization.c.id == org_id).values(**changes, updated_at=clock.stamp())
    )
    return _get(conn, org_id)


@router.get("/{org_id}/delete-impact")
def organization_delete_impact(org_id: int, conn: Connection = Depends(get_conn)):
    _get(conn, org_id)
    return {
        "contacts": count(conn, contact, contact.c.organization_id == org_id),
        "deals": count(conn, deal, deal.c.organization_id == org_id),
    }


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: int, conn: Connection = Depends(get_conn)):
    """R-DEL-1: contacts and deals are kept with no organization (ON DELETE SET NULL)."""
    _get(conn, org_id)
    conn.execute(organization.delete().where(organization.c.id == org_id))
