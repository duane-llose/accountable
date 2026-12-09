from datetime import timedelta

from conftest import TODAY


def _col(board, stage):
    return next(c for c in board["columns"] if c["stage"] == stage)


def test_six_columns_in_order(client):
    board = client.get("/api/pipeline").json()
    assert [c["stage"] for c in board["columns"]] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    ]
    assert [c["open"] for c in board["columns"]] == [True, True, True, True, False, False]
    assert board["closed_window_days"] == 90


def test_column_totals_and_open_totals(client, make):
    org = make.org()
    make.deal(org["id"], stage="new", value_cents=1_000_000)  # expected 100,000
    make.deal(org["id"], stage="new", value_cents=2_000_000)  # expected 200,000
    make.deal(org["id"], stage="proposal", value_cents=1_000_000, probability=33)  # 330,000
    make.deal(org["id"], stage="won", value_cents=5_000_000, close_date=TODAY.isoformat())
    make.deal(org["id"], stage="lost", value_cents=7_000_000, close_date=TODAY.isoformat())
    board = client.get("/api/pipeline").json()
    assert _col(board, "new")["totals"] == {
        "count": 2,
        "value_cents": 3_000_000,
        "expected_cents": 300_000,
    }
    assert _col(board, "proposal")["totals"] == {
        "count": 1,
        "value_cents": 1_000_000,
        "expected_cents": 330_000,
    }
    assert _col(board, "won")["totals"] == {
        "count": 1,
        "value_cents": 5_000_000,
        "expected_cents": 5_000_000,
    }
    assert _col(board, "lost")["totals"] == {
        "count": 1,
        "value_cents": 7_000_000,
        "expected_cents": 0,
    }
    assert board["open_totals"] == {"count": 3, "value_cents": 4_000_000, "expected_cents": 630_000}


def test_closed_columns_show_last_90_days_not_91(client, make):
    org = make.org()
    make.deal(
        org["id"], name="Day 90", stage="won", close_date=(TODAY - timedelta(days=90)).isoformat()
    )
    make.deal(
        org["id"], name="Day 91", stage="won", close_date=(TODAY - timedelta(days=91)).isoformat()
    )
    make.deal(
        org["id"], name="Lost 91", stage="lost", close_date=(TODAY - timedelta(days=91)).isoformat()
    )
    make.deal(
        org["id"],
        name="Old open",
        stage="new",
        close_date=(TODAY - timedelta(days=400)).isoformat(),
    )
    board = client.get("/api/pipeline").json()
    assert [c["name"] for c in _col(board, "won")["cards"]] == ["Day 90"]
    assert _col(board, "lost")["cards"] == []
    assert [c["name"] for c in _col(board, "new")["cards"]] == ["Old open"]


def test_cards_in_position_order_with_late_flag_and_contact(client, make):
    org = make.org(name="Acme")
    nadia = make.contact(first_name="Nadia", last_name="Kerr")
    first = make.deal(
        org["id"],
        name="First",
        stage="new",
        contact_id=nadia["id"],
        close_date=(TODAY - timedelta(days=1)).isoformat(),
    )
    make.deal(org["id"], name="Second", stage="new")
    client.post(
        f"/api/deals/{first['id']}/move", json={"stage": "new", "after_id": first["id"] + 1}
    )
    cards = _col(client.get("/api/pipeline").json(), "new")["cards"]
    assert [c["name"] for c in cards] == ["Second", "First"]
    late = cards[1]
    assert late["late"] is True
    assert late["contact"] == {"id": nadia["id"], "name": "Nadia Kerr"}
    assert late["organization"] == {"id": org["id"], "name": "Acme"}
    assert cards[0]["late"] is False and cards[0]["contact"] is None
