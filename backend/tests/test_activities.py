from .conftest import errors


def test_create_on_contact_and_deal(client, make):
    c = make.contact()
    d = make.deal()
    a1 = make.activity(contact_id=c["id"], type="note", description="Met at expo", occurred_at="2026-12-01T09:30:00")
    assert (a1["contact_id"], a1["deal_id"], a1["at"], a1["done"]) == (c["id"], None, "2026-12-01T09:30:00", False)
    a2 = make.activity(deal_id=d["id"], type="email", follow_up_date="2026-12-10")
    assert (a2["deal_name"], a2["follow_up_date"], a2["at"]) == ("ERP integration", "2026-12-10", "2026-12-06T10:00:00")


# R-ACT-1
def test_validation(client, make):
    c = make.contact()
    d = make.deal()
    assert errors(client.post("/api/activities", json={"type": "note", "description": "x"})) == {
        "contact_id": "Link the activity to one contact or one deal"
    }
    r = client.post("/api/activities", json={"type": "note", "description": "x", "contact_id": c["id"], "deal_id": d["id"]})
    assert "contact_id" in errors(r)
    assert errors(client.post("/api/activities", json={"description": "x", "contact_id": c["id"]})) == {"type": "Type is required"}
    assert "type" in errors(client.post("/api/activities", json={"type": "sms", "description": "x", "contact_id": c["id"]}))
    assert errors(client.post("/api/activities", json={"type": "note", "contact_id": c["id"]})) == {
        "description": "Description is required"
    }
    assert errors(client.post("/api/activities", json={"type": "note", "description": " ", "contact_id": c["id"]})) == {
        "description": "Description is required"
    }
    r = client.post("/api/activities", json={"type": "note", "description": "x", "contact_id": c["id"], "occurred_at": None})
    assert errors(r) == {"occurred_at": "Date is required"}
    assert "contact_id" in errors(client.post("/api/activities", json={"type": "note", "description": "x", "contact_id": 999}))
    assert "deal_id" in errors(client.post("/api/activities", json={"type": "note", "description": "x", "deal_id": 999}))


# R-ACT-2, R-ACT-3
def test_edit_mark_done_delete(client, make):
    c = make.contact()
    a = make.activity(contact_id=c["id"], follow_up_date="2026-12-08")
    r = client.patch(f"/api/activities/{a['id']}", json={"description": "Called back", "type": "email"})
    assert (r.json()["description"], r.json()["type"]) == ("Called back", "email")
    r = client.patch(f"/api/activities/{a['id']}", json={"done": True})
    assert r.json()["done"] is True
    r = client.patch(f"/api/activities/{a['id']}", json={"follow_up_date": ""})
    assert r.json()["follow_up_date"] is None
    assert errors(client.patch(f"/api/activities/{a['id']}", json={"description": ""})) == {"description": "Description is required"}
    assert client.delete(f"/api/activities/{a['id']}").status_code == 204
    assert client.get(f"/api/activities/{a['id']}").status_code == 404


def test_cannot_relink_activity(client, make):
    c = make.contact()
    a = make.activity(contact_id=c["id"])
    assert "deal_id" in errors(client.patch(f"/api/activities/{a['id']}", json={"deal_id": 1}))


# C7
def test_stage_change_entries_are_not_activities(client, make):
    d = make.deal()
    client.patch(f"/api/deals/{d['id']}", json={"stage": "qualified"})
    change = client.get(f"/api/deals/{d['id']}/timeline").json()[0]
    assert change["kind"] == "stage_change"
    assert client.patch(f"/api/activities/{change['id']}", json={"description": "hack"}).status_code == 404
    assert client.delete(f"/api/activities/{change['id']}").status_code == 404
    assert client.get(f"/api/deals/{d['id']}/timeline").json()[0]["description"] == "Moved from New to Qualified"
