"""Business rules as pure functions. No database access here.

Requirement and concern ids refer to docs/spec.md.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Any, Iterable, Mapping, Sequence

STAGES: tuple[str, ...] = ("new", "qualified", "proposal", "negotiation", "won", "lost")
OPEN_STAGES: tuple[str, ...] = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES: frozenset[str] = frozenset({"won", "lost"})
STAGE_LABELS = {s: s.capitalize() for s in STAGES}

# R-RULE-1
USUAL_PROBABILITY = {"new": 10, "qualified": 25, "proposal": 50, "negotiation": 75, "won": 100, "lost": 0}


class _Unset:
    def __repr__(self) -> str:  # pragma: no cover - debugging aid
        return "UNSET"


UNSET: Any = _Unset()


def _check_stage(stage: str) -> None:
    if stage not in USUAL_PROBABILITY:
        raise ValueError(f"Unknown stage: {stage}")


def usual_probability(stage: str) -> int:
    _check_stage(stage)
    return USUAL_PROBABILITY[stage]


@dataclass(frozen=True)
class Outcome:
    stage: str
    probability: int
    close_date: date | None
    stage_changed: bool


def apply_changes(
    *,
    stored_stage: str,
    stored_probability: int,
    stored_close_date: date | None,
    today: date,
    new_stage: str | None = None,
    new_probability: int | None = None,
    new_close_date: Any = UNSET,
    from_board: bool = False,
) -> Outcome:
    """Work out a deal's stage, probability and close date after a save.

    - R-RULE-2: a stage change takes the new stage's usual probability...
    - C4: ...unless the same save also changed the probability by hand
      (sent and different from the stored value). Board moves always use the usual value.
    - R-RULE-3: moving to Won or Lost sets the close date to today, unless the same
      save sets a close date by hand.
    - C5: reopening keeps the close date.
    """
    stage = stored_stage if new_stage is None else new_stage
    _check_stage(stage)
    stage_changed = stage != stored_stage

    hand_probability = new_probability is not None and new_probability != stored_probability
    if stage_changed and (from_board or not hand_probability):
        probability = USUAL_PROBABILITY[stage]
    elif new_probability is not None:
        probability = new_probability
    else:
        probability = stored_probability

    hand_close = new_close_date is not UNSET and new_close_date != stored_close_date
    close_date = stored_close_date if new_close_date is UNSET else new_close_date
    if stage_changed and stage in CLOSED_STAGES and not hand_close:
        close_date = today

    return Outcome(stage=stage, probability=probability, close_date=close_date, stage_changed=stage_changed)


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """A deal still open after its expected close date."""
    return stage not in CLOSED_STAGES and close_date is not None and close_date < today


def expected_revenue(value_cents: int, probability: int) -> int:
    """Value x probability, in whole cents, rounded half up."""
    return (value_cents * probability + 50) // 100


def open_totals(deals: Iterable[Mapping[str, Any]]) -> dict[str, int]:
    value = expected = count = 0
    for d in deals:
        if d["stage"] in CLOSED_STAGES:
            continue
        value += d["value"]
        expected += expected_revenue(d["value"], d["probability"])
        count += 1
    return {"value": value, "expected": expected, "count": count}


def furthest_open_stage(history: Iterable[str]) -> str | None:
    """The furthest open stage in a deal's stage history (for Lost deals, C8)."""
    best = -1
    for s in history:
        if s in OPEN_STAGES:
            best = max(best, OPEN_STAGES.index(s))
    return OPEN_STAGES[best] if best >= 0 else None


def _reach(stage: str, history: Iterable[str]) -> int:
    """Index in the funnel (0..4) the deal reached, or -1 for none."""
    if stage == "won":
        return len(OPEN_STAGES)
    if stage == "lost":
        f = furthest_open_stage(history)
        return OPEN_STAGES.index(f) if f else -1
    return max([OPEN_STAGES.index(stage)] + [OPEN_STAGES.index(s) for s in history if s in OPEN_STAGES])


def funnel(deals: Iterable[Mapping[str, Any]]) -> dict[str, Any]:
    """C8: value of deals that reached each stage or a later one. Won is the last step; Lost is separate."""
    steps = [*OPEN_STAGES, "won"]
    value = [0] * len(steps)
    count = [0] * len(steps)
    lost = {"value": 0, "count": 0}
    for d in deals:
        if d["stage"] == "lost":
            lost["value"] += d["value"]
            lost["count"] += 1
        reached = _reach(d["stage"], d.get("history", ()))
        for i in range(reached + 1):
            value[i] += d["value"]
            count[i] += 1
    return {
        "steps": [{"stage": s, "value": value[i], "count": count[i]} for i, s in enumerate(steps)],
        "lost": lost,
    }


# C13: card order on the board
POSITION_STEP = 1024.0
MIN_GAP = 1e-6
NEW_CARD = "__new__"


def renumber(ids: Sequence[Any]) -> dict[Any, float]:
    return {i: (k + 1) * POSITION_STEP for k, i in enumerate(ids)}


def plan_position(
    column: Sequence[tuple[int, float]], *, before_id: int | None, after_id: int | None
) -> tuple[float, dict[Any, float] | None]:
    """Place a card in a column (ordered by position, without the moving card).

    before_id: the card it goes directly above. after_id: the card it goes directly below.
    With neither, the card goes to the bottom. Returns the new position and, when the gap
    is too small, new positions for the whole column (the moving card under NEW_CARD).
    """
    ids = [i for i, _ in column]
    if before_id is not None and before_id not in ids:
        raise ValueError("before_id is not in the target column")
    if after_id is not None and after_id not in ids:
        raise ValueError("after_id is not in the target column")

    if before_id is not None:
        index = ids.index(before_id)
        if after_id is not None and (index == 0 or ids[index - 1] != after_id):
            raise ValueError("before_id and after_id are not neighbours")
    elif after_id is not None:
        index = ids.index(after_id) + 1
    else:
        index = len(ids)

    above = column[index - 1][1] if index > 0 else None
    below = column[index][1] if index < len(column) else None

    if above is None and below is None:
        return POSITION_STEP, None
    if above is None:
        return below - POSITION_STEP, None
    if below is None:
        return above + POSITION_STEP, None
    if below - above > MIN_GAP:
        return (above + below) / 2, None

    order = [*ids[:index], NEW_CARD, *ids[index:]]
    new = renumber(order)
    return new[NEW_CARD], new
