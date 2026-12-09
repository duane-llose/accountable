from datetime import timedelta

from conftest import TODAY


def test_at_least_one_link_required(client):
    response = client.post("/api/activities", json={"type": "note", "description": "Hello"})
    assert response.status_code == 422
    assert set(response.json()["errors"]) == {"contact_id", "deal_id"}


def test_description_required(client, make):
    contact = make.contact()
    response = client.post(
        "/api/activities", json={"contact_id": contact["id"], "description": " "}
    )
    assert response.status_code == 422
    assert "description" in response.json()["errors"]


def test_defaults_note_and_now(client, make):
    contact = make.contact()
    activity = client.post(
        "/api/activities", json={"contact_id": contact["id"], "description": "Hello"}
    ).json()
    assert activity["type"] == "note"
    assert activity["occurred_at"].startswith(TODAY.isoformat())
    assert activity["occurred_at"].endswith("Z")
    assert activity["follow_up_done"] is False


def test_logging_on_a_deal_links_its_main_contact(make):
    nadia = make.contact(first_name="Nadia", last_name="Kerr")
    deal = make.deal(contact_id=nadia["id"])
    activity = make.activity(deal_id=deal["id"], contact_id=None)
    assert activity["deal"]["id"] == deal["id"]
    assert activity["contact"] == {"id": nadia["id"], "name": "Nadia Kerr"}


def test_logging_on_a_deal_without_main_contact_links_only_the_deal(make):
    deal = make.deal()
    activity = make.activity(deal_id=deal["id"])
    assert activity["contact"] is None


def test_changing_main_contact_later_leaves_earlier_activities_alone(client, make):
    first = make.contact()
    second = make.contact()
    deal = make.deal(contact_id=first["id"])
    activity = make.activity(deal_id=deal["id"])
    client.patch(f"/api/deals/{deal['id']}", json={"contact_id": second["id"]})
    after = client.get(f"/api/activities/{activity['id']}").json()
    assert after["contact"]["id"] == first["id"]


def test_occurred_at_with_offset_is_stored_in_utc(make):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"], occurred_at="2026-06-14T09:30:00-04:00")
    assert activity["occurred_at"] == "2026-06-14T13:30:00Z"


def test_edit(client, make):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"])
    deal = make.deal()
    updated = client.patch(
        f"/api/activities/{activity['id']}",
        json={
            "type": "call",
            "description": "Pricing call",
            "deal_id": deal["id"],
            "follow_up_date": (TODAY + timedelta(days=2)).isoformat(),
        },
    ).json()
    assert updated["type"] == "call"
    assert updated["description"] == "Pricing call"
    assert updated["deal"]["id"] == deal["id"]
    assert updated["contact"]["id"] == contact["id"]


def test_edit_cannot_remove_every_link(client, make):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"])
    response = client.patch(f"/api/activities/{activity['id']}", json={"contact_id": None})
    assert response.status_code == 422


def test_mark_done_and_undo(client, make):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"], follow_up_date=TODAY.isoformat())
    done = client.patch(f"/api/activities/{activity['id']}", json={"follow_up_done": True}).json()
    assert done["follow_up_done"] is True
    undone = client.patch(
        f"/api/activities/{activity['id']}", json={"follow_up_done": False}
    ).json()
    assert undone["follow_up_done"] is False


def test_delete(client, make):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"])
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.get(f"/api/activities/{activity['id']}").status_code == 404
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 404


def test_edit_without_a_time_keeps_the_exact_stored_time(client, make, engine):
    # The API shows times to the second, so the form leaves the time out of an
    # edit that didn't change it, and the stored time keeps its microseconds.
    from accountable.db import activities
    from sqlalchemy import select

    contact = make.contact()
    activity = make.activity(contact_id=contact["id"], occurred_at="2026-06-10T14:30:05.123456Z")
    with engine.connect() as conn:
        before = conn.execute(
            select(activities.c.occurred_at).where(activities.c.id == activity["id"])
        ).scalar_one()
    assert before.microsecond == 123456

    response = client.patch(f"/api/activities/{activity['id']}", json={"description": "Edited"})
    assert response.status_code == 200
    with engine.connect() as conn:
        after = conn.execute(
            select(activities.c.occurred_at).where(activities.c.id == activity["id"])
        ).scalar_one()
    assert after == before
