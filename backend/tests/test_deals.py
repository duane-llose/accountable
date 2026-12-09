from datetime import timedelta

import pytest
from conftest import TODAY


def test_organization_required(client):
    response = client.post(
        "/api/deals", json={"name": "D", "value_cents": 100, "close_date": TODAY.isoformat()}
    )
    assert response.status_code == 422
    assert "organization_id" in response.json()["errors"]


def test_organization_must_exist(client):
    response = client.post(
        "/api/deals",
        json={
            "name": "D",
            "organization_id": 99,
            "value_cents": 100,
            "close_date": TODAY.isoformat(),
        },
    )
    assert response.status_code == 422
    assert "organization_id" in response.json()["errors"]


@pytest.mark.parametrize("value", [-100, 150, "lots"])
def test_value_whole_dollars_zero_or_more(client, make, value):
    org = make.org()
    response = client.post(
        "/api/deals",
        json={
            "name": "D",
            "organization_id": org["id"],
            "value_cents": value,
            "close_date": TODAY.isoformat(),
        },
    )
    assert response.status_code == 422
    assert "value_cents" in response.json()["errors"]


def test_value_zero_allowed(make):
    assert make.deal(value_cents=0)["value_cents"] == 0


@pytest.mark.parametrize("probability", [-1, 101])
def test_probability_zero_to_hundred(client, make, probability):
    org = make.org()
    response = client.post(
        "/api/deals",
        json={
            "name": "D",
            "organization_id": org["id"],
            "value_cents": 100,
            "probability": probability,
            "close_date": TODAY.isoformat(),
        },
    )
    assert response.status_code == 422
    assert "probability" in response.json()["errors"]


def test_name_and_close_date_required(client, make):
    org = make.org()
    response = client.post("/api/deals", json={"organization_id": org["id"], "value_cents": 100})
    assert set(response.json()["errors"]) == {"name", "close_date"}


def test_new_deal_takes_stage_probability_unless_given(make):
    assert make.deal(stage="proposal")["probability"] == 50
    assert make.deal(stage="negotiation", probability=60)["probability"] == 60
    assert make.deal()["stage"] == "new"
    assert make.deal()["probability"] == 10


def test_creation_adds_created_at_stage_change(client, make, engine):
    from accountable.db import stage_changes
    from sqlalchemy import select

    deal = make.deal(stage="qualified")
    with engine.connect() as conn:
        rows = conn.execute(
            select(stage_changes).where(stage_changes.c.deal_id == deal["id"])
        ).all()
    assert [(r.from_stage, r.to_stage) for r in rows] == [(None, "qualified")]


def test_new_deals_go_to_the_bottom_of_their_column(make):
    org = make.org()
    first = make.deal(org["id"], stage="new")
    second = make.deal(org["id"], stage="new")
    other = make.deal(org["id"], stage="proposal")
    assert second["position"] > first["position"]
    assert other["position"] == 1024


def _names(client, **params):
    return [d["name"] for d in client.get("/api/deals", params=params).json()["items"]]


def test_open_won_lost_filters(client, make):
    org = make.org()
    make.deal(org["id"], name="Open one", stage="new")
    make.deal(org["id"], name="Open two", stage="negotiation")
    make.deal(org["id"], name="Won one", stage="won")
    make.deal(org["id"], name="Lost one", stage="lost")
    assert sorted(_names(client, state="open")) == ["Open one", "Open two"]
    assert _names(client, state="won") == ["Won one"]
    assert _names(client, state="lost") == ["Lost one"]
    assert len(_names(client)) == 4


def test_search_by_name_organization_and_contact(client, make):
    halberd = make.org(name="Halberd Insurance")
    other = make.org(name="Other")
    nadia = make.contact(first_name="Nadia", last_name="Kerr")
    make.deal(halberd["id"], name="Claims workflow")
    make.deal(other["id"], name="Portal", contact_id=nadia["id"])
    make.deal(other["id"], name="Something else")
    assert _names(client, search="claims") == ["Claims workflow"]
    assert _names(client, search="HALBERD") == ["Claims workflow"]
    assert _names(client, search="kerr") == ["Portal"]
    assert _names(client, search="nadia kerr") == ["Portal"]


def test_default_sort_by_close_date(client, make):
    org = make.org()
    make.deal(org["id"], name="Later", close_date=(TODAY + timedelta(days=20)).isoformat())
    make.deal(org["id"], name="Sooner", close_date=(TODAY + timedelta(days=2)).isoformat())
    make.deal(org["id"], name="Earlier", close_date=(TODAY - timedelta(days=5)).isoformat())
    assert _names(client) == ["Earlier", "Sooner", "Later"]


@pytest.mark.parametrize(
    "sort",
    ["name", "organization", "contact", "stage", "value", "probability", "expected", "close_date"],
)
def test_sort_both_ways(client, make, sort):
    a = make.org(name="Alpha")
    b = make.org(name="Bravo")
    x = make.contact(first_name="X", last_name="Able")
    y = make.contact(first_name="Y", last_name="Baker")
    make.deal(
        a["id"],
        name="One",
        contact_id=y["id"],
        stage="proposal",
        value_cents=300_000,
        close_date=(TODAY + timedelta(days=3)).isoformat(),
    )
    make.deal(
        b["id"],
        name="Two",
        contact_id=x["id"],
        stage="new",
        value_cents=1_000_000,
        close_date=(TODAY + timedelta(days=1)).isoformat(),
    )
    make.deal(
        a["id"],
        name="Three",
        contact_id=x["id"],
        stage="won",
        value_cents=200_000,
        close_date=(TODAY + timedelta(days=2)).isoformat(),
    )
    asc = _names(client, sort=sort, order="asc")
    desc = _names(client, sort=sort, order="desc")
    assert len(asc) == 3
    if sort == "stage":
        assert asc == ["Two", "One", "Three"]
    if sort == "expected":
        # One: 150,000 cents; Two: 100,000; Three: 200,000
        assert asc == ["Two", "One", "Three"]
    if sort not in ("organization", "contact"):
        assert desc == list(reversed(asc))


def test_late_flag(client, make):
    org = make.org()
    yesterday = (TODAY - timedelta(days=1)).isoformat()
    late = make.deal(org["id"], stage="proposal", close_date=yesterday)
    today_deal = make.deal(org["id"], stage="proposal", close_date=TODAY.isoformat())
    assert late["late"] is True
    assert today_deal["late"] is False
    won = client.patch(
        f"/api/deals/{late['id']}", json={"stage": "won", "close_date": yesterday}
    ).json()
    assert won["late"] is False


def test_expected_revenue_rounding(make):
    deal = make.deal(value_cents=1_234_500, stage="qualified")
    assert deal["expected_cents"] == 308_625
    odd = make.deal(value_cents=100, probability=33)
    assert odd["expected_cents"] == 33
    assert make.deal(value_cents=300, probability=50)["expected_cents"] == 150


def test_contact_must_exist(client, make):
    org = make.org()
    response = client.post(
        "/api/deals",
        json={
            "name": "D",
            "organization_id": org["id"],
            "contact_id": 99,
            "value_cents": 100,
            "close_date": TODAY.isoformat(),
        },
    )
    assert response.status_code == 422
    assert "contact_id" in response.json()["errors"]


def test_update_cannot_clear_required_fields(client, make):
    deal = make.deal()
    response = client.patch(
        f"/api/deals/{deal['id']}", json={"organization_id": None, "name": None}
    )
    assert response.status_code == 422
    assert set(response.json()["errors"]) == {"organization_id", "name"}
