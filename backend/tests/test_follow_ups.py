from datetime import timedelta

from conftest import TODAY


def _date(days):
    return (TODAY + timedelta(days=days)).isoformat()


def test_groups_and_boundaries(client, make):
    contact = make.contact()
    for days, label in [
        (-3, "older"),
        (-1, "yesterday"),
        (0, "today"),
        (1, "tomorrow"),
        (7, "day 7"),
        (8, "day 8"),
    ]:
        make.activity(contact_id=contact["id"], description=label, follow_up_date=_date(days))
    make.activity(
        contact_id=contact["id"], description="done", follow_up_date=_date(0), follow_up_done=True
    )
    make.activity(contact_id=contact["id"], description="no date")

    body = client.get("/api/follow-ups").json()

    def descriptions(group):
        return [e["description"] for e in body[group]["items"]]

    assert descriptions("overdue") == ["older", "yesterday"]
    assert descriptions("today") == ["today"]
    assert descriptions("upcoming") == ["tomorrow", "day 7"]
    assert [body[g]["count"] for g in ("overdue", "today", "upcoming")] == [2, 1, 2]


def test_marking_done_removes_it(client, make):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"], follow_up_date=_date(-1))
    assert client.get("/api/follow-ups").json()["overdue"]["count"] == 1
    client.patch(f"/api/activities/{activity['id']}", json={"follow_up_done": True})
    assert client.get("/api/follow-ups").json()["overdue"]["count"] == 0
