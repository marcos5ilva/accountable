from .conftest import errors


def test_crud(client, make):
    org = make.org()
    c = make.contact(organization_id=org["id"])
    d = make.deal("ERP", value=48_200_00, organization_id=org["id"], main_contact_id=c["id"], close_date="2027-01-15")
    assert (d["stage"], d["probability"]) == ("new", 10)
    assert d["organization_name"] == "Northwind Traders" and d["main_contact_name"] == "Dana Ortiz"
    r = client.patch(f"/api/deals/{d['id']}", json={"name": "ERP v2", "value": 50_000_00})
    assert r.json()["name"] == "ERP v2" and r.json()["value"] == 50_000_00
    assert client.delete(f"/api/deals/{d['id']}").status_code == 204
    assert client.get(f"/api/deals/{d['id']}").status_code == 404


# R-DEAL-1
def test_validation(client, make):
    assert errors(client.post("/api/deals", json={"value": 1})) == {"name": "Name is required"}
    assert errors(client.post("/api/deals", json={"name": "D"})) == {"value": "Value is required"}
    assert errors(client.post("/api/deals", json={"name": "D", "value": -1})) == {"value": "Value must be zero or more"}
    assert errors(client.post("/api/deals", json={"name": "D", "value": 1, "probability": 101})) == {
        "probability": "Probability must be between 0 and 100"
    }
    assert "probability" in errors(client.post("/api/deals", json={"name": "D", "value": 1, "probability": -1}))
    assert "stage" in errors(client.post("/api/deals", json={"name": "D", "value": 1, "stage": "won-ish"}))
    assert "stage" in errors(client.post("/api/deals", json={"name": "D", "value": 1, "stage": None}))
    assert make.deal("Zero", value=0)["value"] == 0
    d = make.deal()
    assert errors(client.patch(f"/api/deals/{d['id']}", json={"stage": None})) == {"stage": "Stage is required"}
    assert errors(client.patch(f"/api/deals/{d['id']}", json={"value": None})) == {"value": "Value is required"}


# C6
def test_main_contact_must_belong_to_organization(client, make):
    a = make.org("A")
    b = make.org("B")
    ca = make.contact("CA", organization_id=a["id"])
    loner = make.contact("Loner")
    r = client.post("/api/deals", json={"name": "D", "value": 1, "organization_id": b["id"], "main_contact_id": ca["id"]})
    assert errors(r) == {"main_contact_id": "The main contact must belong to the deal's organization"}
    r = client.post("/api/deals", json={"name": "D", "value": 1, "main_contact_id": ca["id"]})
    assert "main_contact_id" in errors(r)
    assert make.deal("D", main_contact_id=loner["id"])["main_contact_id"] == loner["id"]
    r = client.post("/api/deals", json={"name": "D", "value": 1, "organization_id": a["id"], "main_contact_id": loner["id"]})
    assert "main_contact_id" in errors(r)
    r = client.post("/api/deals", json={"name": "D", "value": 1, "main_contact_id": 999})
    assert "main_contact_id" in errors(r)


def test_changing_organization_clears_mismatched_main_contact(client, make):
    a = make.org("A")
    b = make.org("B")
    ca = make.contact("CA", organization_id=a["id"])
    d = make.deal("D", organization_id=a["id"], main_contact_id=ca["id"])
    r = client.patch(f"/api/deals/{d['id']}", json={"organization_id": b["id"]})
    assert r.status_code == 200
    assert (r.json()["organization_id"], r.json()["main_contact_id"]) == (b["id"], None)


def test_changing_organization_with_a_matching_contact(client, make):
    a = make.org("A")
    b = make.org("B")
    ca = make.contact("CA", organization_id=a["id"])
    cb = make.contact("CB", organization_id=b["id"])
    d = make.deal("D", organization_id=a["id"], main_contact_id=ca["id"])
    r = client.patch(f"/api/deals/{d['id']}", json={"organization_id": b["id"], "main_contact_id": cb["id"]})
    assert r.json()["main_contact_id"] == cb["id"]
    r = client.patch(f"/api/deals/{d['id']}", json={"main_contact_id": ca["id"]})
    assert "main_contact_id" in errors(r)


# R-RULE-4
def test_stage_change_rows(client, make):
    d = make.deal(stage="qualified")
    timeline = client.get(f"/api/deals/{d['id']}/timeline").json()
    assert [(e["from_stage"], e["to_stage"]) for e in timeline] == [(None, "qualified")]

    client.patch(f"/api/deals/{d['id']}", json={"stage": "proposal"})
    client.patch(f"/api/deals/{d['id']}", json={"name": "Renamed"})  # no stage change, no row
    client.patch(f"/api/deals/{d['id']}", json={"stage": "proposal"})  # same stage, no row
    client.patch(f"/api/deals/{d['id']}", json={"stage": "negotiation"})
    timeline = client.get(f"/api/deals/{d['id']}/timeline").json()
    assert [(e["from_stage"], e["to_stage"]) for e in timeline] == [
        ("proposal", "negotiation"),
        ("qualified", "proposal"),
        (None, "qualified"),
    ]
    assert timeline[0]["description"] == "Moved from Proposal to Negotiation"
    assert timeline[0]["at"] == "2026-12-06T10:00:00"


# R-RULE-2/3, C4 on the server
def test_patch_applies_rules(client, make):
    d = make.deal(stage="proposal", close_date="2027-02-01")
    assert d["probability"] == 50
    d = client.patch(f"/api/deals/{d['id']}", json={"probability": 60}).json()
    assert d["probability"] == 60  # hand-set kept
    d = client.patch(f"/api/deals/{d['id']}", json={"stage": "negotiation", "probability": 60}).json()
    assert d["probability"] == 75  # resent unchanged -> usual
    d = client.patch(f"/api/deals/{d['id']}", json={"stage": "proposal", "probability": 40}).json()
    assert d["probability"] == 40  # C4
    d = client.patch(f"/api/deals/{d['id']}", json={"stage": "won"}).json()
    assert (d["probability"], d["close_date"]) == (100, "2026-12-06")
    d = client.patch(f"/api/deals/{d['id']}", json={"close_date": "2026-12-01"}).json()
    assert d["close_date"] == "2026-12-01"
    d = client.patch(f"/api/deals/{d['id']}", json={"stage": "negotiation"}).json()
    assert (d["close_date"], d["is_late"]) == ("2026-12-01", True)  # C5


def test_create_closed_deal_gets_today(make):
    assert make.deal(stage="lost")["close_date"] == "2026-12-06"
    assert make.deal(stage="won", close_date="2026-10-01")["close_date"] == "2026-10-01"


def test_create_with_hand_set_probability(make):
    assert make.deal(stage="proposal", probability=65)["probability"] == 65


# R-DEAL-3, R-DEAL-4
def test_list_has_names_expected_revenue_and_late(client, make):
    org = make.org()
    c = make.contact(organization_id=org["id"])
    make.deal("Late", value=1000_00, stage="proposal", close_date="2026-12-05", organization_id=org["id"], main_contact_id=c["id"])
    make.deal("Due today", value=1000_00, stage="proposal", close_date="2026-12-06")
    make.deal("Won past", value=1000_00, stage="won", close_date="2026-01-01")
    rows = {d["name"]: d for d in client.get("/api/deals").json()}
    late = rows["Late"]
    assert (late["organization_name"], late["main_contact_name"]) == ("Northwind Traders", "Dana Ortiz")
    assert late["expected_revenue"] == 500_00
    assert late["is_late"] is True
    assert rows["Due today"]["is_late"] is False
    assert rows["Won past"]["is_late"] is False


# R-DEL-3
def test_delete_removes_activities_and_stage_changes(client, make, db_file):
    from sqlalchemy import create_engine, func, select

    from backend.app.db import activity, deal_stage_change

    d = make.deal()
    client.patch(f"/api/deals/{d['id']}", json={"stage": "qualified"})
    make.activity(deal_id=d["id"])
    make.activity(deal_id=d["id"], type="email")
    assert client.get(f"/api/deals/{d['id']}/delete-impact").json() == {"activities": 2}
    client.delete(f"/api/deals/{d['id']}")
    with create_engine(f"sqlite:///{db_file}").connect() as conn:
        assert conn.execute(select(func.count()).select_from(activity)).scalar() == 0
        assert conn.execute(select(func.count()).select_from(deal_stage_change)).scalar() == 0
