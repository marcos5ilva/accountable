from .conftest import errors


def column(client, stage):
    return [d["name"] for d in client.get("/api/deals").json() if d["stage"] == stage]


def move(client, deal, **body):
    return client.post(f"/api/deals/{deal['id']}/move", json=body)


def test_new_deals_go_to_the_bottom(client, make):
    for n in "ABC":
        make.deal(n)
    assert column(client, "new") == ["A", "B", "C"]


def test_move_within_column_changes_order_only(client, make):
    a, b, c = (make.deal(n, probability=33) for n in "ABC")
    r = move(client, c, stage="new", before_id=a["id"])
    assert r.status_code == 200
    assert r.json()["probability"] == 33  # no stage change, hand-set kept
    assert column(client, "new") == ["C", "A", "B"]
    r = move(client, c, stage="new", after_id=a["id"], before_id=b["id"])
    assert column(client, "new") == ["A", "C", "B"]
    timeline = client.get(f"/api/deals/{c['id']}/timeline").json()
    assert len(timeline) == 1  # only the creation entry


# R-PIPE-3
def test_move_to_another_column(client, make):
    a = make.deal("A", stage="proposal", probability=60)
    x = make.deal("X", stage="negotiation")
    y = make.deal("Y", stage="negotiation")
    r = move(client, a, stage="negotiation", after_id=x["id"], before_id=y["id"])
    assert (r.json()["stage"], r.json()["probability"]) == ("negotiation", 75)
    assert column(client, "negotiation") == ["X", "A", "Y"]
    timeline = client.get(f"/api/deals/{a['id']}/timeline").json()
    assert (timeline[0]["from_stage"], timeline[0]["to_stage"]) == ("proposal", "negotiation")


# C5
def test_move_to_won_and_back(client, make):
    a = make.deal("A", stage="negotiation", close_date="2026-11-20")
    r = move(client, a, stage="won").json()
    assert (r["stage"], r["probability"], r["close_date"]) == ("won", 100, "2026-12-06")
    r = move(client, a, stage="lost").json()
    assert (r["probability"], r["close_date"]) == (0, "2026-12-06")
    r = move(client, a, stage="proposal").json()
    assert (r["stage"], r["probability"], r["close_date"], r["is_late"]) == ("proposal", 50, "2026-12-06", False)


def test_order_survives_reading_again(client, make):
    ds = [make.deal(n) for n in "ABCDE"]
    move(client, ds[4], stage="new", before_id=ds[0]["id"])
    move(client, ds[2], stage="new", after_id=ds[4]["id"], before_id=ds[0]["id"])
    first = column(client, "new")
    assert first == ["E", "C", "A", "B", "D"]
    assert column(client, "new") == first


def test_many_moves_in_same_gap_renumber(client, make):
    a = make.deal("A")
    b = make.deal("B")
    movers = [make.deal(f"M{i}", stage="qualified") for i in range(60)]
    for m in movers:
        r = move(client, m, stage="new", after_id=a["id"])
        assert r.status_code == 200
    expected = ["A"] + [f"M{i}" for i in reversed(range(60))] + ["B"]
    assert column(client, "new") == expected
    assert b


def test_bad_moves_change_nothing(client, make):
    a = make.deal("A")
    b = make.deal("B", stage="qualified")
    assert client.post("/api/deals/999/move", json={"stage": "new"}).status_code == 404
    r = move(client, a, stage="qualified", before_id=999)
    assert r.status_code == 422
    r = move(client, a, stage="qualified", before_id=a["id"])  # itself is not in the target column
    assert r.status_code == 422
    assert "stage" in errors(move(client, a, stage="archived"))
    deal = client.get(f"/api/deals/{a['id']}").json()
    assert deal["stage"] == "new"
    assert len(client.get(f"/api/deals/{a['id']}/timeline").json()) == 1
    assert b
