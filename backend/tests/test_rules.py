"""Pure business rules (backend/app/rules.py). No database."""

from datetime import date

import pytest

from backend.app import rules
from backend.app.rules import UNSET

TODAY = date(2026, 12, 6)


# R-RULE-1
@pytest.mark.parametrize(
    "stage,expected",
    [("new", 10), ("qualified", 25), ("proposal", 50), ("negotiation", 75), ("won", 100), ("lost", 0)],
)
def test_usual_probability(stage, expected):
    assert rules.usual_probability(stage) == expected


def test_unknown_stage_is_rejected():
    with pytest.raises(ValueError):
        rules.usual_probability("archived")


def change(stage="proposal", probability=50, close_date=date(2027, 1, 15), **kw):
    return rules.apply_changes(
        stored_stage=stage, stored_probability=probability, stored_close_date=close_date, today=TODAY, **kw
    )


# R-RULE-2
def test_stage_change_with_probability_left_takes_usual():
    r = change(stage="proposal", probability=50, new_stage="negotiation")
    assert (r.stage, r.probability, r.stage_changed) == ("negotiation", 75, True)


def test_stage_change_with_probability_resent_unchanged_takes_usual():
    r = change(stage="proposal", probability=60, new_stage="negotiation", new_probability=60)
    assert r.probability == 75


def test_stage_change_drops_hand_set_probability():
    r = change(stage="proposal", probability=63, new_stage="qualified")
    assert r.probability == 25


# C4
def test_stage_and_probability_changed_together_keeps_hand_value():
    r = change(stage="proposal", probability=50, new_stage="negotiation", new_probability=90)
    assert (r.stage, r.probability) == ("negotiation", 90)


def test_board_move_always_applies_usual_probability():
    r = change(stage="proposal", probability=50, new_stage="negotiation", new_probability=90, from_board=True)
    assert r.probability == 75


def test_probability_without_stage_change_is_kept():
    r = change(stage="proposal", probability=50, new_probability=33)
    assert (r.stage, r.probability, r.stage_changed) == ("proposal", 33, False)


def test_same_stage_sent_again_is_not_a_change():
    r = change(stage="proposal", probability=63, new_stage="proposal")
    assert (r.probability, r.stage_changed) == (63, False)


def test_nothing_changed():
    r = change()
    assert (r.stage, r.probability, r.close_date, r.stage_changed) == ("proposal", 50, date(2027, 1, 15), False)


# R-RULE-3
@pytest.mark.parametrize("closed", ["won", "lost"])
def test_closing_sets_close_date_to_today(closed):
    r = change(new_stage=closed)
    assert r.close_date == TODAY
    assert r.probability == rules.usual_probability(closed)


def test_closing_with_hand_set_close_date_in_same_save_keeps_it():
    r = change(new_stage="won", new_close_date=date(2026, 12, 1))
    assert r.close_date == date(2026, 12, 1)


def test_hand_edited_close_date_after_closing_is_kept():
    r = change(stage="won", probability=100, close_date=TODAY, new_close_date=date(2026, 11, 30))
    assert (r.stage, r.close_date) == ("won", date(2026, 11, 30))


def test_close_date_can_be_cleared():
    r = change(new_close_date=None)
    assert r.close_date is None


def test_moving_between_closed_stages_resets_close_date():
    r = change(stage="won", probability=100, close_date=date(2026, 10, 1), new_stage="lost")
    assert r.close_date == TODAY


# C5
def test_reopening_keeps_close_date():
    r = change(stage="won", probability=100, close_date=date(2026, 11, 2), new_stage="negotiation")
    assert (r.stage, r.probability, r.close_date) == ("negotiation", 75, date(2026, 11, 2))
    assert rules.is_late(r.stage, r.close_date, TODAY)


def test_open_to_open_keeps_close_date():
    r = change(new_stage="new")
    assert r.close_date == date(2027, 1, 15)


def test_apply_changes_rejects_unknown_stage():
    with pytest.raises(ValueError):
        change(new_stage="archived")


# is_late
@pytest.mark.parametrize(
    "stage,close,late",
    [
        ("proposal", date(2026, 12, 5), True),
        ("new", date(2025, 1, 1), True),
        ("proposal", TODAY, False),
        ("proposal", date(2026, 12, 7), False),
        ("won", date(2026, 1, 1), False),
        ("lost", date(2026, 1, 1), False),
        ("negotiation", None, False),
    ],
)
def test_is_late(stage, close, late):
    assert rules.is_late(stage, close, TODAY) is late


# R-RULE-5
def test_expected_revenue_in_cents():
    assert rules.expected_revenue(4_820_000, 50) == 2_410_000
    assert rules.expected_revenue(0, 75) == 0
    assert rules.expected_revenue(12_345, 0) == 0


def test_expected_revenue_rounds_half_up():
    assert rules.expected_revenue(1, 50) == 1  # 0.5 cent -> 1
    assert rules.expected_revenue(3, 10) == 0  # 0.3 cent -> 0
    assert rules.expected_revenue(7, 10) == 1  # 0.7 cent -> 1


def test_open_totals_leave_out_won_and_lost():
    deals = [
        {"stage": "new", "value": 100_00, "probability": 10},
        {"stage": "negotiation", "value": 200_00, "probability": 80},
        {"stage": "won", "value": 999_00, "probability": 100},
        {"stage": "lost", "value": 555_00, "probability": 0},
    ]
    assert rules.open_totals(deals) == {"value": 300_00, "expected": 10_00 + 160_00, "count": 2}


# C8
def test_furthest_open_stage():
    assert rules.furthest_open_stage(["new", "qualified", "proposal", "lost"]) == "proposal"
    assert rules.furthest_open_stage(["new", "negotiation", "qualified", "lost"]) == "negotiation"
    assert rules.furthest_open_stage(["lost"]) is None
    assert rules.furthest_open_stage([]) is None


def test_funnel():
    deals = [
        {"stage": "negotiation", "value": 100, "history": ["new", "qualified", "proposal", "negotiation"]},
        {"stage": "new", "value": 10, "history": ["new"]},
        {"stage": "won", "value": 1000, "history": ["new", "won"]},
        {"stage": "lost", "value": 50, "history": ["new", "qualified", "proposal", "lost"]},
        {"stage": "lost", "value": 7, "history": ["lost"]},
        # history that skipped stages: reaching proposal counts for new and qualified too
        {"stage": "proposal", "value": 5, "history": ["proposal"]},
    ]
    f = rules.funnel(deals)
    by = {s["stage"]: s for s in f["steps"]}
    assert [s["stage"] for s in f["steps"]] == ["new", "qualified", "proposal", "negotiation", "won"]
    assert by["new"] == {"stage": "new", "value": 1165, "count": 5}
    assert by["qualified"] == {"stage": "qualified", "value": 1155, "count": 4}
    assert by["proposal"] == {"stage": "proposal", "value": 1155, "count": 4}
    assert by["negotiation"] == {"stage": "negotiation", "value": 1100, "count": 2}
    assert by["won"] == {"stage": "won", "value": 1000, "count": 1}
    assert f["lost"] == {"value": 57, "count": 2}


# C13
def col(*pairs):
    return [(i, p) for i, p in pairs]


def test_position_in_empty_column():
    pos, renum = rules.plan_position([], before_id=None, after_id=None)
    assert pos == rules.POSITION_STEP and renum is None


def test_position_at_bottom_by_default():
    pos, _ = rules.plan_position(col((1, 1024.0), (2, 2048.0)), before_id=None, after_id=None)
    assert pos == 2048.0 + rules.POSITION_STEP


def test_position_at_top():
    pos, _ = rules.plan_position(col((1, 1024.0), (2, 2048.0)), before_id=1, after_id=None)
    assert pos == 0.0


def test_position_between_neighbours():
    pos, _ = rules.plan_position(col((1, 1024.0), (2, 2048.0)), before_id=2, after_id=1)
    assert pos == 1536.0


def test_position_after_last():
    pos, _ = rules.plan_position(col((1, 1024.0), (2, 2048.0)), before_id=None, after_id=2)
    assert pos == 3072.0


def test_position_after_only_in_middle():
    pos, _ = rules.plan_position(col((1, 1024.0), (2, 2048.0)), before_id=None, after_id=1)
    assert pos == 1536.0


def test_position_unknown_neighbour():
    with pytest.raises(ValueError):
        rules.plan_position(col((1, 1024.0)), before_id=99, after_id=None)
    with pytest.raises(ValueError):
        rules.plan_position(col((1, 1024.0)), before_id=None, after_id=99)


def test_position_neighbours_must_be_adjacent():
    with pytest.raises(ValueError):
        rules.plan_position(col((1, 1.0), (2, 2.0), (3, 3.0)), before_id=3, after_id=1)


def test_hundred_drops_in_the_same_gap_keep_order():
    column = [(1, 1024.0), (2, 2048.0)]
    next_id = 100
    renumbered_once = False
    for _ in range(100):
        # always drop straight after card 1
        pos, renum = rules.plan_position(column, before_id=None, after_id=1)
        if renum:
            renumbered_once = True
            column = [(i, renum[i]) for i, _ in column]
            pos = renum[rules.NEW_CARD]
        idx = next(k for k, (i, _) in enumerate(column) if i == 1) + 1
        column.insert(idx, (next_id, pos))
        positions = [p for _, p in column]
        assert positions == sorted(positions) and len(set(positions)) == len(positions)
        next_id += 1
    assert renumbered_once
    # newest drop is directly under card 1, card 2 is last
    assert column[0][0] == 1 and column[1][0] == next_id - 1 and column[-1][0] == 2


def test_renumber():
    assert rules.renumber([5, 3, 9]) == {5: 1024.0, 3: 2048.0, 9: 3072.0}
