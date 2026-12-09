from .conftest import errors


def test_crud(client, make):
    org = make.org("Northwind Traders", website="northwind.example", industry="Logistics", notes="Big one")
    assert org["name"] == "Northwind Traders" and org["industry"] == "Logistics"
    assert client.get(f"/api/organizations/{org['id']}").json()["website"] == "northwind.example"

    r = client.patch(f"/api/organizations/{org['id']}", json={"industry": "Retail", "website": ""})
    assert r.status_code == 200
    assert r.json()["industry"] == "Retail" and r.json()["website"] is None
    assert r.json()["name"] == "Northwind Traders"

    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404


def test_name_required(client):
    assert errors(client.post("/api/organizations", json={})) == {"name": "Name is required"}
    assert errors(client.post("/api/organizations", json={"name": "   "})) == {"name": "Name is required"}


def test_name_cannot_be_blanked(client, make):
    org = make.org()
    assert errors(client.patch(f"/api/organizations/{org['id']}", json={"name": ""})) == {"name": "Name is required"}


def test_unknown_organization(client):
    assert client.get("/api/organizations/999").status_code == 404
    assert client.patch("/api/organizations/999", json={"name": "x"}).status_code == 404
    assert client.delete("/api/organizations/999").status_code == 404


# R-ORG-2
def test_list_has_counts_and_open_value(client, make):
    org = make.org("Northwind")
    other = make.org("Acme")
    make.contact("A", organization_id=org["id"])
    make.contact("B", organization_id=org["id"])
    make.deal("Open 1", value=100_00, organization_id=org["id"], stage="proposal")
    make.deal("Open 2", value=50_00, organization_id=org["id"], stage="new")
    make.deal("Won", value=999_00, organization_id=org["id"], stage="won")
    make.deal("Lost", value=777_00, organization_id=org["id"], stage="lost")
    rows = {o["name"]: o for o in client.get("/api/organizations").json()}
    assert rows["Northwind"]["contact_count"] == 2
    assert rows["Northwind"]["open_deal_count"] == 2
    assert rows["Northwind"]["open_value"] == 150_00
    assert (rows["Acme"]["contact_count"], rows["Acme"]["open_deal_count"], rows["Acme"]["open_value"]) == (0, 0, 0)
    assert other["id"] != org["id"]


# R-DEL-1
def test_delete_keeps_contacts_and_deals_without_organization(client, make):
    org = make.org()
    c1 = make.contact("A", organization_id=org["id"])
    make.contact("B", organization_id=org["id"])
    d = make.deal("D", organization_id=org["id"], main_contact_id=c1["id"])
    assert client.get(f"/api/organizations/{org['id']}/delete-impact").json() == {"contacts": 2, "deals": 1}

    client.delete(f"/api/organizations/{org['id']}")
    contacts = client.get("/api/contacts").json()
    assert len(contacts) == 2 and all(c["organization_id"] is None for c in contacts)
    deal = client.get(f"/api/deals/{d['id']}").json()
    assert deal["organization_id"] is None
    # contact and deal both have no organization now, so the main contact still matches
    assert deal["main_contact_id"] == c1["id"]
