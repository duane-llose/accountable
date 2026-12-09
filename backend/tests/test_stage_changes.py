from datetime import timedelta

from accountable.db import stage_changes
from conftest import TODAY
from sqlalchemy import select


def _history(engine, deal_id):
    with engine.connect() as conn:
        rows = conn.execute(
            select(stage_changes.c.from_stage, stage_changes.c.to_stage)
            .where(stage_changes.c.deal_id == deal_id)
            .order_by(stage_changes.c.id)
        ).all()
    return [tuple(r) for r in rows]


def test_stage_change_sets_new_probability(client, make):
    deal = make.deal()
    updated = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}).json()
    assert updated["stage"] == "proposal"
    assert updated["probability"] == 50


def test_stage_and_probability_together_keep_the_given_probability(client, make):
    deal = make.deal()
    updated = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "proposal", "probability": 40}
    ).json()
    assert updated["probability"] == 40


def test_hand_set_probability_survives_edits_without_stage_change(client, make):
    deal = make.deal(stage="qualified")
    client.patch(f"/api/deals/{deal['id']}", json={"probability": 33})
    updated = client.patch(
        f"/api/deals/{deal['id']}",
        json={"name": "Renamed", "value_cents": 500_000, "stage": "qualified"},
    ).json()
    assert updated["probability"] == 33
    assert updated["name"] == "Renamed"


def test_won_and_lost_set_close_date_to_today(client, make):
    future = (TODAY + timedelta(days=40)).isoformat()
    won = make.deal(close_date=future)
    lost = make.deal(close_date=future)
    assert (
        client.patch(f"/api/deals/{won['id']}", json={"stage": "won"}).json()["close_date"]
        == TODAY.isoformat()
    )
    assert (
        client.patch(f"/api/deals/{lost['id']}", json={"stage": "lost"}).json()["close_date"]
        == TODAY.isoformat()
    )
    won_body = client.get(f"/api/deals/{won['id']}").json()
    assert won_body["probability"] == 100
    assert client.get(f"/api/deals/{lost['id']}").json()["probability"] == 0


def test_won_with_close_date_given_keeps_it(client, make):
    deal = make.deal()
    last_week = (TODAY - timedelta(days=7)).isoformat()
    updated = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "won", "close_date": last_week}
    ).json()
    assert updated["close_date"] == last_week


def test_reopening_keeps_close_date_and_takes_open_probability(client, make, fixed_clock):
    deal = make.deal()
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    fixed_clock.set(TODAY + timedelta(days=3))
    reopened = client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"}).json()
    assert reopened["close_date"] == TODAY.isoformat()
    assert reopened["probability"] == 75


def test_every_change_adds_one_history_row(client, make, engine):
    deal = make.deal()
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"})
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "won"})
    assert _history(engine, deal["id"]) == [
        (None, "new"),
        ("new", "qualified"),
        ("qualified", "proposal"),
        ("proposal", "won"),
    ]


def test_saving_without_stage_change_adds_none(client, make, engine):
    deal = make.deal(stage="proposal")
    client.patch(f"/api/deals/{deal['id']}", json={"name": "New name", "stage": "proposal"})
    client.patch(f"/api/deals/{deal['id']}", json={"value_cents": 100})
    assert _history(engine, deal["id"]) == [(None, "proposal")]


def test_stage_change_by_form_moves_card_to_bottom_of_new_column(client, make):
    org = make.org()
    existing = make.deal(org["id"], stage="proposal")
    deal = make.deal(org["id"], stage="new")
    moved = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}).json()
    assert moved["position"] > existing["position"]
