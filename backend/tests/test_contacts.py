from .conftest import errors


def test_crud_and_default_status(client, make):
    org = make.org()
    c = make.contact("Dana Ortiz", email="dana@northwind.example", phone="555-0100", job_title="CFO", organization_id=org["id"])
    assert c["status"] == "lead"  # R-CON-1
    assert c["organization_name"] == "Northwind Traders"

    r = client.patch(f"/api/contacts/{c['id']}", json={"status": "customer", "phone": ""})
    assert r.status_code == 200 and r.json()["status"] == "customer" and r.json()["phone"] is None
    assert client.get("/api/contacts").json()[0]["status"] == "customer"

    assert client.delete(f"/api/contacts/{c['id']}").status_code == 204
    assert client.get(f"/api/contacts/{c['id']}").status_code == 404


def test_validation(client, make):
    assert errors(client.post("/api/contacts", json={"email": "x@y.com"})) == {"name": "Name is required"}
    assert errors(client.post("/api/contacts", json={"name": "A", "email": "not-an-email"})) == {
        "email": "Enter a valid email address, like name@company.com"
    }
    assert "status" in errors(client.post("/api/contacts", json={"name": "A", "status": "vip"}))
    assert "organization_id" in errors(client.post("/api/contacts", json={"name": "A", "organization_id": 999}))
    c = make.contact("A", email="")
    assert c["email"] is None


# R-DEL-2
def test_delete_removes_activities_and_clears_main_contact(client, make):
    org = make.org()
    c = make.contact("A", organization_id=org["id"])
    d1 = make.deal("D1", organization_id=org["id"], main_contact_id=c["id"])
    make.deal("D2", organization_id=org["id"], main_contact_id=c["id"])
    make.activity(contact_id=c["id"])
    make.activity(contact_id=c["id"], type="note")
    on_deal = make.activity(deal_id=d1["id"])
    assert client.get(f"/api/contacts/{c['id']}/delete-impact").json() == {"activities": 2, "deals": 2}

    client.delete(f"/api/contacts/{c['id']}")
    deals = client.get("/api/deals").json()
    assert len(deals) == 2 and all(d["main_contact_id"] is None for d in deals)
    assert client.get(f"/api/activities/{on_deal['id']}").status_code == 200  # the deal's activity stays
    assert client.get(f"/api/deals/{d1['id']}/timeline").json()[0]["kind"] == "activity"


# C6
def test_moving_contact_clears_old_organization_deals(client, make):
    old = make.org("Old")
    new = make.org("New")
    c = make.contact("A", organization_id=old["id"])
    d1 = make.deal("D1", organization_id=old["id"], main_contact_id=c["id"])
    d2 = make.deal("D2", organization_id=old["id"], main_contact_id=c["id"])
    r = client.patch(f"/api/contacts/{c['id']}", json={"organization_id": new["id"]})
    assert r.status_code == 200
    assert r.json()["cleared_deals"] == 2
    assert r.json()["organization_id"] == new["id"]
    for d in (d1, d2):
        assert client.get(f"/api/deals/{d['id']}").json()["main_contact_id"] is None


def test_editing_contact_without_moving_clears_nothing(client, make):
    org = make.org()
    c = make.contact("A", organization_id=org["id"])
    d = make.deal("D", organization_id=org["id"], main_contact_id=c["id"])
    r = client.patch(f"/api/contacts/{c['id']}", json={"organization_id": org["id"], "name": "B"})
    assert r.json()["cleared_deals"] == 0
    assert client.get(f"/api/deals/{d['id']}").json()["main_contact_id"] == c["id"]


def test_moving_contact_out_of_any_organization(client, make):
    org = make.org()
    c = make.contact("A", organization_id=org["id"])
    make.deal("D", organization_id=org["id"], main_contact_id=c["id"])
    assert client.patch(f"/api/contacts/{c['id']}", json={"organization_id": None}).json()["cleared_deals"] == 1
