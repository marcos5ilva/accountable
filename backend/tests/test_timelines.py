from backend.app import clock

from .conftest import NOW


def at(h, m=0):
    return NOW.replace(hour=h, minute=m).isoformat()


# R-ACT-4
def test_deal_timeline_newest_first(client, make):
    d = make.deal()  # created 10:00
    make.activity(deal_id=d["id"], description="old", occurred_at=at(8))
    make.activity(deal_id=d["id"], description="newest", occurred_at=at(12))
    clock.freeze(NOW.replace(hour=11))
    client.patch(f"/api/deals/{d['id']}", json={"stage": "qualified"})
    t = client.get(f"/api/deals/{d['id']}/timeline").json()
    assert [e["description"] for e in t] == ["newest", "Moved from New to Qualified", "Created at New", "old"]


# C9
def test_contact_timeline_includes_main_contact_deals(client, make):
    org = make.org()
    dana = make.contact("Dana", organization_id=org["id"])
    sam = make.contact("Sam", organization_id=org["id"])
    d = make.deal("Fleet tracking", organization_id=org["id"], main_contact_id=dana["id"])
    make.activity(contact_id=dana["id"], description="Own note", occurred_at=at(9))
    make.activity(deal_id=d["id"], description="Deal call", occurred_at=at(11))
    make.activity(contact_id=sam["id"], description="Sam note", occurred_at=at(12))

    t = client.get(f"/api/contacts/{dana['id']}/timeline").json()
    assert [e["description"] for e in t] == ["Deal call", "Created at New", "Own note"]
    assert t[0]["deal_name"] == "Fleet tracking"
    assert t[1]["deal_name"] == "Fleet tracking"

    # The deal's main contact changes: the deal entries move to Sam.
    client.patch(f"/api/deals/{d['id']}", json={"main_contact_id": sam["id"]})
    assert [e["description"] for e in client.get(f"/api/contacts/{dana['id']}/timeline").json()] == ["Own note"]
    assert [e["description"] for e in client.get(f"/api/contacts/{sam['id']}/timeline").json()] == [
        "Sam note",
        "Deal call",
        "Created at New",
    ]


def test_unknown_record_timeline(client):
    assert client.get("/api/contacts/9/timeline").status_code == 404
    assert client.get("/api/deals/9/timeline").status_code == 404
