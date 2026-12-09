from itertools import pairwise

import pytest
from conftest import TODAY


@pytest.fixture
def column(make):
    """Three cards in Proposal at 1024, 2048 and 3072."""
    org = make.org()
    cards = [make.deal(org["id"], name=f"P{i}", stage="proposal") for i in range(3)]
    assert [c["position"] for c in cards] == [1024, 2048, 3072]
    return org, cards


def _move(client, deal, **body):
    response = client.post(f"/api/deals/{deal['id']}/move", json=body)
    assert response.status_code == 200, response.text
    return response.json()


def _order(client, stage):
    board = client.get("/api/pipeline").json()
    col = next(c for c in board["columns"] if c["stage"] == stage)
    return [card["name"] for card in col["cards"]]


def test_drop_between_two_cards_gives_midpoint(client, make, column):
    org, (p0, p1, _) = column
    card = make.deal(org["id"], name="X", stage="new")
    moved = _move(client, card, stage="proposal", after_id=p0["id"], before_id=p1["id"])
    assert moved["position"] == 1536
    assert _order(client, "proposal") == ["P0", "X", "P1", "P2"]


def test_drop_at_top_and_bottom(client, make, column):
    org, (p0, _, p2) = column
    top = make.deal(org["id"], name="Top", stage="new")
    bottom = make.deal(org["id"], name="Bottom", stage="new")
    assert _move(client, top, stage="proposal", before_id=p0["id"])["position"] == 0
    assert _move(client, bottom, stage="proposal", after_id=p2["id"])["position"] == 3072 + 1024
    assert _order(client, "proposal") == ["Top", "P0", "P1", "P2", "Bottom"]


def test_only_one_neighbour_given_finds_the_other(client, make, column):
    org, (p0, _, _) = column
    card = make.deal(org["id"], name="X", stage="new")
    assert _move(client, card, stage="proposal", after_id=p0["id"])["position"] == 1536


def test_drop_into_empty_column(client, make):
    deal = make.deal(stage="new")
    moved = _move(client, deal, stage="negotiation")
    assert moved["stage"] == "negotiation"
    assert moved["position"] == 1024


def test_move_within_the_same_column(client, column):
    _, (p0, p1, p2) = column
    _move(client, p2, stage="proposal", before_id=p0["id"])
    assert _order(client, "proposal") == ["P2", "P0", "P1"]
    _move(client, p2, stage="proposal", after_id=p0["id"], before_id=p1["id"])
    assert _order(client, "proposal") == ["P0", "P2", "P1"]
    _move(client, p0, stage="proposal", after_id=p1["id"])
    assert _order(client, "proposal") == ["P2", "P1", "P0"]


def test_sixty_drops_into_one_gap_renumber_and_keep_order(client, make):
    org = make.org()
    left = make.deal(org["id"], name="Left", stage="qualified")
    right = make.deal(org["id"], name="Right", stage="qualified")
    expected = ["Left", "Right"]
    for i in range(60):
        card = make.deal(org["id"], name=f"C{i}", stage="new")
        # Always drop just after Left: each card halves the remaining gap.
        board = client.get("/api/pipeline").json()
        col = next(c for c in board["columns"] if c["stage"] == "qualified")
        below = col["cards"][1]
        _move(client, card, stage="qualified", after_id=left["id"], before_id=below["id"])
        expected.insert(1, f"C{i}")
    assert _order(client, "qualified") == expected
    positions = [
        c["position"]
        for c in next(
            c for c in client.get("/api/pipeline").json()["columns"] if c["stage"] == "qualified"
        )["cards"]
    ]
    gaps = [b - a for a, b in pairwise(positions)]
    assert min(gaps) >= 1e-6
    assert right["id"]


def test_move_to_new_column_applies_stage_rules(client, make):
    deal = make.deal(stage="qualified", close_date="2026-09-01")
    won = _move(client, deal, stage="won")
    assert won["stage"] == "won"
    assert won["probability"] == 100
    assert won["close_date"] == TODAY.isoformat()
    reopened = _move(client, deal, stage="proposal")
    assert reopened["probability"] == 50
    assert reopened["close_date"] == TODAY.isoformat()


def test_neighbours_from_another_column_are_refused(client, make, column):
    org, (p0, _, _) = column
    card = make.deal(org["id"], stage="new")
    response = client.post(
        f"/api/deals/{card['id']}/move", json={"stage": "negotiation", "after_id": p0["id"]}
    )
    assert response.status_code == 422
    assert "after_id" in response.json()["errors"]
    unchanged = client.get(f"/api/deals/{card['id']}").json()
    assert unchanged["stage"] == "new"


def test_neighbours_out_of_order_or_missing_are_refused(client, make, column):
    org, (p0, p1, _) = column
    card = make.deal(org["id"], stage="new")
    out_of_order = client.post(
        f"/api/deals/{card['id']}/move",
        json={"stage": "proposal", "after_id": p1["id"], "before_id": p0["id"]},
    )
    assert out_of_order.status_code == 422
    missing = client.post(
        f"/api/deals/{card['id']}/move", json={"stage": "proposal", "after_id": 999}
    )
    assert missing.status_code == 422
    itself = client.post(
        f"/api/deals/{card['id']}/move", json={"stage": "new", "after_id": card["id"]}
    )
    assert itself.status_code == 422


def test_move_missing_deal_is_404(client):
    assert client.post("/api/deals/999/move", json={"stage": "won"}).status_code == 404
