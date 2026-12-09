from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import Connection, select

from .. import clock, rules
from ..db import deal
from ..deps import ApiError, get_conn, iso, parse_date
from ..schemas import DealMove
from .deals import _get, record_stage_change

router = APIRouter(prefix="/deals", tags=["pipeline"])


@router.post("/{deal_id}/move")
def move_deal(deal_id: int, body: DealMove, conn: Connection = Depends(get_conn)):
    """R-PIPE-3: change stage and/or place on the board in one transaction."""
    current = _get(conn, deal_id)
    column = [
        (r.id, r.position)
        for r in conn.execute(
            select(deal.c.id, deal.c.position)
            .where(deal.c.stage == body.stage, deal.c.id != deal_id)
            .order_by(deal.c.position, deal.c.id)
        )
    ]
    try:
        position, renumbered = rules.plan_position(column, before_id=body.before_id, after_id=body.after_id)
    except ValueError as e:
        raise ApiError(422, str(e)) from None

    outcome = rules.apply_changes(
        stored_stage=current["stage"],
        stored_probability=current["probability"],
        stored_close_date=parse_date(current["close_date"]),
        today=clock.today(),
        new_stage=body.stage,
        from_board=True,
    )
    now = clock.stamp()
    if renumbered:
        for other_id, pos in renumbered.items():
            if other_id != rules.NEW_CARD:
                conn.execute(deal.update().where(deal.c.id == other_id).values(position=pos))
    conn.execute(
        deal.update()
        .where(deal.c.id == deal_id)
        .values(
            stage=outcome.stage,
            probability=outcome.probability,
            close_date=iso(outcome.close_date),
            position=position,
            updated_at=now,
        )
    )
    if outcome.stage_changed:
        record_stage_change(conn, deal_id, current["stage"], outcome.stage)
    return _get(conn, deal_id)
