"""Every dashboard figure, checked against values worked out by hand on a
small fixed data set."""

from datetime import date, datetime, time, timedelta

import pytest
from accountable.db import activities, deals, organizations, stage_changes
from accountable.rules import STAGE_PROBABILITY
from sqlalchemy import insert


def add_deal(conn, org_id, name, stage, value_cents, close, created, history, probability=None):
    """A deal with its full stage history, one day per step from `created`."""
    deal_id = conn.execute(
        insert(deals).values(
            name=name,
            organization_id=org_id,
            stage=stage,
            value_cents=value_cents,
            probability=STAGE_PROBABILITY[stage] if probability is None else probability,
            close_date=close,
            position=1024,
            created_at=datetime.combine(created, time(9)),
            updated_at=datetime.combine(created, time(9)),
        )
    ).inserted_primary_key[0]
    previous = None
    for i, to_stage in enumerate(history):
        conn.execute(
            insert(stage_changes).values(
                deal_id=deal_id,
                from_stage=previous,
                to_stage=to_stage,
                changed_at=datetime.combine(created + timedelta(days=i), time(9)),
            )
        )
        previous = to_stage
    assert history[-1] == stage
    return deal_id


@pytest.fixture
def data(engine):
    D = date
    with engine.begin() as conn:
        org = conn.execute(insert(organizations).values(name="Acme")).inserted_primary_key[0]
        ids = {}
        ids["D1"] = add_deal(
            conn, org, "D1", "new", 1_000_000, D(2026, 7, 10), D(2026, 5, 1), ["new"]
        )
        ids["D2"] = add_deal(
            conn,
            org,
            "D2",
            "qualified",
            2_000_000,
            D(2026, 6, 5),
            D(2026, 4, 1),
            ["new", "qualified"],
        )
        ids["D3"] = add_deal(
            conn,
            org,
            "D3",
            "proposal",
            3_000_000,
            D(2026, 6, 30),
            D(2026, 3, 1),
            ["new", "proposal"],
        )
        ids["D4"] = add_deal(
            conn,
            org,
            "D4",
            "negotiation",
            4_000_000,
            D(2026, 5, 20),
            D(2026, 1, 10),
            ["new", "qualified", "proposal", "negotiation"],
        )
        ids["D5"] = add_deal(
            conn,
            org,
            "D5",
            "won",
            5_000_000,
            D(2026, 6, 2),
            D(2026, 2, 1),
            ["new", "qualified", "proposal", "negotiation", "won"],
        )
        ids["D6"] = add_deal(
            conn, org, "D6", "won", 6_000_000, D(2026, 5, 10), D(2026, 1, 5), ["new", "won"]
        )
        ids["D7"] = add_deal(
            conn, org, "D7", "won", 7_000_000, D(2025, 7, 15), D(2025, 6, 1), ["new", "won"]
        )
        ids["D8"] = add_deal(
            conn, org, "D8", "won", 1_500_000, D(2025, 6, 30), D(2025, 5, 1), ["new", "won"]
        )
        ids["D9"] = add_deal(
            conn,
            org,
            "D9",
            "lost",
            8_000_000,
            D(2026, 4, 10),
            D(2026, 2, 15),
            ["new", "qualified", "proposal", "lost"],
        )
        ids["D10"] = add_deal(
            conn,
            org,
            "D10",
            "proposal",
            2_500_000,
            D(2026, 8, 1),
            D(2026, 3, 15),
            ["new", "qualified", "proposal", "negotiation", "proposal"],
        )
        ids["D11"] = add_deal(
            conn,
            org,
            "D11",
            "negotiation",
            1_000_000,
            D(2026, 9, 1),
            D(2026, 4, 20),
            ["new", "won", "negotiation"],
        )
        follow_ups = [
            ("Overdue", D(2026, 6, 10), False, datetime(2026, 6, 15, 9)),
            ("Due today", D(2026, 6, 15), False, datetime(2026, 6, 14, 9)),
            ("Tomorrow", D(2026, 6, 16), False, datetime(2026, 6, 13, 9)),
            ("Day 7", D(2026, 6, 22), False, datetime(2026, 6, 12, 9)),
            ("Day 8", D(2026, 6, 23), False, datetime(2026, 1, 1, 9)),
            ("Done", D(2026, 6, 10), True, datetime(2026, 1, 1, 8)),
        ]
        for text, due, done, when in follow_ups:
            conn.execute(
                insert(activities).values(
                    type="call",
                    deal_id=ids["D1"],
                    description=text,
                    occurred_at=when,
                    follow_up_date=due,
                    follow_up_done=done,
                )
            )
    return ids


def test_tiles(client, data):
    tiles = client.get("/api/dashboard").json()["tiles"]
    assert tiles["open_pipeline"] == {"count": 6, "value_cents": 13_500_000}
    assert tiles["expected_cents"] == 7_100_000
    assert tiles["won_this_month"] == {
        "count": 1,
        "value_cents": 5_000_000,
        "last_month": "2026-05",
        "last_month_value_cents": 6_000_000,
    }
    assert tiles["follow_ups"] == {"overdue": 1, "today": 1, "upcoming": 2}


def test_twelve_months_with_empty_months_as_zero(client, data):
    months = client.get("/api/dashboard").json()["months"]
    assert [m["month"] for m in months] == [
        "2025-07",
        "2025-08",
        "2025-09",
        "2025-10",
        "2025-11",
        "2025-12",
        "2026-01",
        "2026-02",
        "2026-03",
        "2026-04",
        "2026-05",
        "2026-06",
    ]
    values = {m["month"]: (m["won_count"], m["won_value_cents"]) for m in months}
    assert values["2025-07"] == (1, 7_000_000)
    assert values["2026-05"] == (1, 6_000_000)
    assert values["2026-06"] == (1, 5_000_000)
    assert sum(1 for v in values.values() if v == (0, 0)) == 9
    assert [m["partial"] for m in months] == [False] * 11 + [True]


def test_pipeline_by_stage_late_and_closing_this_month(client, data):
    body = client.get("/api/dashboard").json()
    assert [
        (s["stage"], s["count"], s["value_cents"], s["expected_cents"])
        for s in body["pipeline_by_stage"]
    ] == [
        ("new", 1, 1_000_000, 100_000),
        ("qualified", 1, 2_000_000, 500_000),
        ("proposal", 2, 5_500_000, 2_750_000),
        ("negotiation", 2, 5_000_000, 3_750_000),
    ]
    assert body["late"] == {"count": 2, "value_cents": 6_000_000}
    assert body["closing_this_month"] == {"count": 2, "value_cents": 5_000_000}


def test_funnel_with_skipped_reversed_and_lost_histories(client, data):
    body = client.get("/api/dashboard").json()
    assert body["funnel_since"] == "2025-07-01"
    steps = [
        (s["stage"], s["count"], s["value_cents"], s["pct_of_previous"]) for s in body["funnel"]
    ]
    assert steps == [
        ("new", 9, 32_500_000, None),
        ("qualified", 8, 31_500_000, 96.9),
        ("proposal", 7, 29_500_000, 93.7),
        ("negotiation", 5, 18_500_000, 62.7),
        ("won", 2, 11_000_000, 59.5),
    ]


def test_seven_newest_entries(client, data):
    recent = client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 7
    summary = [
        (e["kind"], e["description"] or f"{e['deal']['name']}:{e['to_stage']}") for e in recent
    ]
    assert summary == [
        ("activity", "Overdue"),
        ("activity", "Due today"),
        ("activity", "Tomorrow"),
        ("activity", "Day 7"),
        ("stage_change", "D1:new"),  # May 1
        ("stage_change", "D11:negotiation"),  # April 22
        ("stage_change", "D11:won"),  # April 21
    ]
    assert recent[0]["deal"]["name"] == "D1"


def test_empty_database(client):
    body = client.get("/api/dashboard").json()
    assert body["tiles"]["open_pipeline"] == {"count": 0, "value_cents": 0}
    assert len(body["months"]) == 12
    assert [s["pct_of_previous"] for s in body["funnel"]] == [None] * 5
    assert body["recent"] == []


def _won(conn, org, name, close, value=1_000_000):
    return add_deal(
        conn, org, name, "won", value, close, close - timedelta(days=10), ["new", "won"]
    )


def test_on_first_of_january(client, engine, fixed_clock):
    fixed_clock.set(date(2027, 1, 1))
    with engine.begin() as conn:
        org = conn.execute(insert(organizations).values(name="Acme")).inserted_primary_key[0]
        _won(conn, org, "Dec 31", date(2026, 12, 31), 2_000_000)
        _won(conn, org, "Jan 1", date(2027, 1, 1), 3_000_000)
        _won(conn, org, "Feb 1 last year", date(2026, 2, 1), 4_000_000)
        _won(conn, org, "Jan 31 last year", date(2026, 1, 31), 5_000_000)
        add_deal(
            conn,
            org,
            "Late",
            "proposal",
            6_000_000,
            date(2026, 12, 31),
            date(2026, 11, 1),
            ["new", "proposal"],
        )
        add_deal(
            conn, org, "Closing", "new", 7_000_000, date(2027, 1, 31), date(2026, 12, 1), ["new"]
        )
    body = client.get("/api/dashboard").json()
    won = body["tiles"]["won_this_month"]
    assert (won["count"], won["value_cents"]) == (1, 3_000_000)
    assert (won["last_month"], won["last_month_value_cents"]) == ("2026-12", 2_000_000)
    months = body["months"]
    assert months[0]["month"] == "2026-02" and months[-1]["month"] == "2027-01"
    values = {m["month"]: m["won_value_cents"] for m in months}
    assert values["2026-02"] == 4_000_000
    assert values["2026-12"] == 2_000_000
    assert values["2027-01"] == 3_000_000
    assert sum(values.values()) == 9_000_000
    assert body["late"] == {"count": 1, "value_cents": 6_000_000}
    assert body["closing_this_month"] == {"count": 1, "value_cents": 7_000_000}
    assert body["funnel_since"] == "2026-02-01"


def test_on_thirty_first_of_march(client, engine, fixed_clock):
    fixed_clock.set(date(2026, 3, 31))
    with engine.begin() as conn:
        org = conn.execute(insert(organizations).values(name="Acme")).inserted_primary_key[0]
        _won(conn, org, "Mar 31", date(2026, 3, 31), 1_000_000)
        _won(conn, org, "Mar 1", date(2026, 3, 1), 2_000_000)
        _won(conn, org, "Feb 28", date(2026, 2, 28), 3_000_000)
        _won(conn, org, "Apr 1 last year", date(2025, 4, 1), 4_000_000)
        _won(conn, org, "Mar 31 last year", date(2025, 3, 31), 5_000_000)
    body = client.get("/api/dashboard").json()
    won = body["tiles"]["won_this_month"]
    assert (won["count"], won["value_cents"]) == (2, 3_000_000)
    assert (won["last_month"], won["last_month_value_cents"]) == ("2026-02", 3_000_000)
    months = body["months"]
    assert months[0]["month"] == "2025-04" and months[-1]["month"] == "2026-03"
    values = {m["month"]: m["won_value_cents"] for m in months}
    assert values["2025-04"] == 4_000_000
    assert values["2026-03"] == 3_000_000
    assert sum(values.values()) == 10_000_000
