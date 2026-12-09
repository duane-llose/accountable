"""R45: with the large data set, every API call in normal use answers within
300 ms. The data is loaded once for the whole module."""

import time

import pytest
from accountable import clock
from accountable.db import activities, contacts, deals, organizations
from accountable.main import create_app
from accountable.seed import seed
from conftest import TODAY
from fastapi.testclient import TestClient
from sqlalchemy import func, select

LIMIT_MS = 300


@pytest.fixture(scope="module")
def large(tmp_path_factory):
    patch = pytest.MonkeyPatch()
    patch.setattr(clock, "today", lambda: TODAY)
    app = create_app(tmp_path_factory.mktemp("large") / "large.db", seed_new=False)
    with TestClient(base_url="http://127.0.0.1", app=app) as client:
        seed(app.state.engine, large=True)
        yield client
    patch.undo()


def test_large_data_set_size(large):
    engine = large.app.state.engine
    with engine.connect() as conn:
        sizes = [
            conn.execute(select(func.count()).select_from(t)).scalar_one()
            for t in (organizations, contacts, deals, activities)
        ]
    assert sizes == [1000, 5000, 2000, 20000]


def _busiest_organization(client) -> int:
    rows = client.get("/api/organizations", params={"sort": "contacts", "order": "desc"}).json()
    return rows["items"][0]["id"]


@pytest.mark.parametrize(
    ("path", "params"),
    [
        ("/api/organizations", {}),
        ("/api/organizations", {"search": "ha", "sort": "open_pipeline", "order": "desc"}),
        ("/api/organizations", {"sort": "contacts", "page": 10}),
        ("/api/contacts", {}),
        ("/api/contacts", {"search": "kerr", "sort": "organization"}),
        ("/api/contacts", {"status": "lead", "sort": "status", "order": "desc", "page": 20}),
        ("/api/deals", {}),
        ("/api/deals", {"search": "fleet", "sort": "expected", "order": "desc"}),
        ("/api/deals", {"state": "open", "sort": "contact"}),
        ("/api/dashboard", {}),
        ("/api/pipeline", {}),
        ("/api/follow-ups", {}),
        ("/api/search-options/contacts", {"q": "na"}),
        ("ORG_TIMELINE", {}),
        ("ORG", {}),
    ],
)
def test_answers_within_300_ms(large, path, params):
    if path in ("ORG_TIMELINE", "ORG"):
        org = _busiest_organization(large)
        path = (
            f"/api/organizations/{org}/timeline"
            if path == "ORG_TIMELINE"
            else f"/api/organizations/{org}"
        )
    large.get(path, params=params)  # warm up
    timings = []
    for _ in range(3):
        started = time.perf_counter()
        response = large.get(path, params=params)
        timings.append((time.perf_counter() - started) * 1000)
        assert response.status_code == 200
    assert min(timings) < LIMIT_MS, f"{path} took {min(timings):.0f} ms"
