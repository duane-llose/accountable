from datetime import date, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import insert, text
from sqlalchemy.exc import IntegrityError

from accountable.db import activities, contacts, deals, organizations
from accountable.main import create_app


def test_foreign_keys_and_wal_are_on(engine):
    with engine.connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1
        assert conn.execute(text("PRAGMA journal_mode")).scalar() == "wal"


def _org(conn) -> int:
    return conn.execute(insert(organizations).values(name="Acme")).inserted_primary_key[0]


def test_check_constraint_rejects_bad_status(engine):
    with pytest.raises(IntegrityError):
        with engine.begin() as conn:
            conn.execute(insert(contacts).values(first_name="A", last_name="B", status="vip"))


def test_check_constraint_rejects_bad_stage(engine):
    with pytest.raises(IntegrityError):
        with engine.begin() as conn:
            conn.execute(
                insert(deals).values(
                    name="D",
                    organization_id=_org(conn),
                    stage="maybe",
                    value_cents=0,
                    probability=10,
                    close_date=date(2026, 1, 1),
                    position=1,
                )
            )


def test_check_constraint_rejects_activity_with_no_links(engine):
    with pytest.raises(IntegrityError):
        with engine.begin() as conn:
            conn.execute(
                insert(activities).values(
                    type="note", description="x", occurred_at=datetime(2026, 1, 1)
                )
            )


def test_data_survives_a_restart(fixed_clock, db_file):
    with TestClient(base_url="http://127.0.0.1", app=create_app(db_file, seed_new=False)) as first:
        created = first.post("/api/organizations", json={"name": "Larchmont Freight"}).json()
    with TestClient(base_url="http://127.0.0.1", app=create_app(db_file, seed_new=False)) as second:
        response = second.get(f"/api/organizations/{created['id']}")
        assert response.status_code == 200
        assert response.json()["name"] == "Larchmont Freight"
