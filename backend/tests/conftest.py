"""Shared fixtures: a temporary database per test, a fixed clock, a client,
and small builders for records."""

from collections.abc import Iterator
from datetime import UTC, date, datetime, time, timedelta

import pytest
from accountable import clock
from accountable.main import create_app
from fastapi.testclient import TestClient

TODAY = date(2026, 6, 15)


class Clock:
    """A fixed clock that tests can move."""

    def __init__(self, today: date):
        self.day = today
        self.time = time(12, 0)
        self._tick = 0

    def today(self) -> date:
        return self.day

    def now(self) -> datetime:
        # Each call moves on a second, so records made one after another
        # have distinct times, as they would in real use.
        self._tick += 1
        moment = datetime.combine(self.day, self.time) + timedelta(seconds=self._tick)
        return moment.replace(tzinfo=None)

    def set(self, day: date) -> None:
        self.day = day


@pytest.fixture
def fixed_clock(monkeypatch) -> Clock:
    fake = Clock(TODAY)
    monkeypatch.setattr(clock, "today", fake.today)
    monkeypatch.setattr(clock, "now", fake.now)
    return fake


@pytest.fixture
def db_file(tmp_path):
    return tmp_path / "test.db"


@pytest.fixture
def client(fixed_clock, db_file, monkeypatch) -> Iterator[TestClient]:
    monkeypatch.delenv("ACCOUNTABLE_TEST", raising=False)
    app = create_app(db_file, seed_new=False)
    with TestClient(
        base_url="http://127.0.0.1", app=app, raise_server_exceptions=False
    ) as test_client:
        yield test_client


@pytest.fixture
def engine(client):
    return client.app.state.engine


class Builder:
    """Creates records through the API, with sensible defaults."""

    def __init__(self, client: TestClient):
        self.client = client
        self._n = 0

    def _next(self) -> int:
        self._n += 1
        return self._n

    def _post(self, path: str, body: dict) -> dict:
        response = self.client.post(path, json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def org(self, **fields) -> dict:
        body = {"name": f"Org {self._next()}"} | fields
        return self._post("/api/organizations", body)

    def contact(self, **fields) -> dict:
        n = self._next()
        body = {"first_name": "Pat", "last_name": f"Person{n}"} | fields
        return self._post("/api/contacts", body)

    def deal(self, organization_id: int | None = None, **fields) -> dict:
        if organization_id is None:
            organization_id = self.org()["id"]
        body = {
            "name": f"Deal {self._next()}",
            "organization_id": organization_id,
            "value_cents": 1_000_000,
            "close_date": (TODAY + timedelta(days=30)).isoformat(),
        } | fields
        return self._post("/api/deals", body)

    def activity(self, **fields) -> dict:
        body = {"type": "note", "description": f"Activity {self._next()}"} | fields
        return self._post("/api/activities", body)


@pytest.fixture
def make(client) -> Builder:
    return Builder(client)


def utc(dt: datetime) -> str:
    return dt.replace(tzinfo=UTC).isoformat().replace("+00:00", "Z")
