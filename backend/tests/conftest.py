"""Temp database per test, frozen clock, TestClient and small factories."""

from __future__ import annotations

from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from backend.app import clock
from backend.app.main import create_app

NOW = datetime(2026, 12, 6, 10, 0, 0)


@pytest.fixture(autouse=True)
def frozen_clock():
    clock.freeze(NOW)
    yield NOW
    clock.freeze(None)


@pytest.fixture
def db_file(tmp_path):
    return tmp_path / "test.db"


@pytest.fixture
def client(db_file):
    with TestClient(create_app(db_file, seed=False)) as c:
        yield c


class Factory:
    def __init__(self, client: TestClient):
        self.c = client

    def _post(self, url, body):
        r = self.c.post(url, json=body)
        assert r.status_code == 201, r.text
        return r.json()

    def org(self, name="Northwind Traders", **kw):
        return self._post("/api/organizations", {"name": name, **kw})

    def contact(self, name="Dana Ortiz", **kw):
        return self._post("/api/contacts", {"name": name, **kw})

    def deal(self, name="ERP integration", value=1_000_00, **kw):
        return self._post("/api/deals", {"name": name, "value": value, **kw})

    def activity(self, description="Called about pricing", type="call", **kw):
        return self._post("/api/activities", {"type": type, "description": description, **kw})


@pytest.fixture
def make(client):
    return Factory(client)


def errors(response):
    assert response.status_code == 422, response.text
    return response.json()["errors"]
