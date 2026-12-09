from datetime import datetime, timedelta
from itertools import pairwise

import pytest
from accountable import clock, rules
from accountable.db import activities, contacts, deals, organizations, stage_changes
from accountable.main import create_app
from accountable.seed import seed
from conftest import TODAY
from fastapi.testclient import TestClient
from sqlalchemy import select

FIXED_NOW = datetime.combine(TODAY, datetime.min.time()) + timedelta(hours=16)


@pytest.fixture
def seeded(engine, monkeypatch):
    monkeypatch.setattr(clock, "now", lambda: FIXED_NOW)
    seed(engine)
    return engine


def _all(engine, table):
    with engine.connect() as conn:
        return [dict(r) for r in conn.execute(select(table).order_by(table.c.id)).mappings()]


def _scalar(engine, query):
    with engine.connect() as conn:
        return conn.execute(query).scalar_one()


def test_same_output_twice(seeded):
    first = {
        t.name: _all(seeded, t) for t in (organizations, contacts, deals, stage_changes, activities)
    }
    seed(seeded)
    second = {
        t.name: _all(seeded, t) for t in (organizations, contacts, deals, stage_changes, activities)
    }
    assert first == second


def test_sizes_and_mix(seeded):
    orgs = _all(seeded, organizations)
    people = _all(seeded, contacts)
    assert len(orgs) == 30
    assert len({o["industry"] for o in orgs}) == 8
    assert len({o["name"] for o in orgs}) == 30
    assert all(o["website"].endswith(".example") for o in orgs)
    assert len(people) == 120
    statuses = [p["status"] for p in people]
    assert (statuses.count("lead"), statuses.count("qualified"), statuses.count("customer")) == (
        48,
        30,
        42,
    )
    without = [p for p in people if p["organization_id"] is None]
    assert 1 <= len(without) <= 10
    titles = [p["job_title"] for p in people]
    managers = [t for t in titles if any(w in t for w in ("Manager", "Director", "Head"))]
    assert len(managers) / len(titles) > 0.75
    assert len(_all(seeded, deals)) == 80
    assert len(_all(seeded, activities)) == 400


def test_deals(seeded):
    rows = _all(seeded, deals)
    assert {d["stage"] for d in rows} == set(rules.STAGE_KEYS)
    values = [d["value_cents"] // 100 for d in rows]
    assert min(values) >= 5_000 and max(values) <= 150_000
    assert min(values) < 15_000 and max(values) > 90_000
    late = [d for d in rows if rules.is_late(d["stage"], d["close_date"], TODAY)]
    assert len(late) == 5
    open_on_time = [d for d in rows if d["stage"] in rules.OPEN_STAGES and d not in late]
    assert all(TODAY <= d["close_date"] <= TODAY + timedelta(days=122) for d in open_on_time)
    with_contact = [d for d in rows if d["contact_id"]]
    assert len(with_contact) > 60


def test_won_and_lost_in_each_of_the_last_twelve_months(seeded):
    rows = _all(seeded, deals)
    for back in range(12):
        index = TODAY.year * 12 + TODAY.month - 1 - back
        month = (index // 12, index % 12 + 1)
        for stage in ("won", "lost"):
            hits = [
                d
                for d in rows
                if d["stage"] == stage and (d["close_date"].year, d["close_date"].month) == month
            ]
            assert hits, f"no {stage} deal in {month}"
    assert all(d["close_date"] <= TODAY for d in rows if d["stage"] in ("won", "lost"))


def test_every_history_ends_at_the_current_stage(seeded):
    rows = {d["id"]: d for d in _all(seeded, deals)}
    changes = _all(seeded, stage_changes)
    by_deal: dict[int, list] = {}
    for change in changes:
        by_deal.setdefault(change["deal_id"], []).append(change)
    assert set(by_deal) == set(rows)
    for deal_id, history in by_deal.items():
        history.sort(key=lambda c: (c["changed_at"], c["id"]))
        assert history[0]["from_stage"] is None
        assert history[0]["to_stage"] == "new"
        assert history[-1]["to_stage"] == rows[deal_id]["stage"]
        for before, after in pairwise(history):
            assert after["from_stage"] == before["to_stage"]
        assert all(c["changed_at"] <= FIXED_NOW for c in history)


def test_follow_ups(seeded):
    rows = _all(seeded, activities)
    pending = [a for a in rows if a["follow_up_date"] and not a["follow_up_done"]]
    overdue = [a for a in pending if a["follow_up_date"] < TODAY]
    today = [a for a in pending if a["follow_up_date"] == TODAY]
    upcoming = [a for a in pending if TODAY < a["follow_up_date"] <= TODAY + timedelta(days=7)]
    assert (len(overdue), len(today), len(upcoming)) == (4, 2, 6)
    linked_both = [a for a in rows if a["contact_id"] and a["deal_id"]]
    assert len(linked_both) > 200
    assert all(a["occurred_at"] <= FIXED_NOW for a in rows)


def test_new_database_is_seeded_on_startup_and_existing_one_is_not(fixed_clock, tmp_path):
    path = tmp_path / "fresh.db"
    with TestClient(base_url="http://127.0.0.1", app=create_app(path)) as client:
        assert client.get("/api/organizations").json()["total"] == 30
        client.post("/api/organizations", json={"name": "Mine"})
    with TestClient(base_url="http://127.0.0.1", app=create_app(path)) as client:
        assert client.get("/api/organizations").json()["total"] == 31


def test_dashboard_on_sample_data(fixed_clock, seeded, client):
    body = client.get("/api/dashboard").json()
    assert body["tiles"]["follow_ups"] == {"overdue": 4, "today": 2, "upcoming": 6}
    assert body["late"]["count"] == 5
    assert all(m["won_count"] >= 1 for m in body["months"])
    assert len(body["recent"]) == 7
