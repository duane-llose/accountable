from datetime import datetime, timedelta

from accountable.db import activities
from conftest import TODAY
from sqlalchemy import insert


def _descriptions(page):
    return [e["description"] or f"{e['from_stage']}->{e['to_stage']}" for e in page["items"]]


def test_deal_timeline_has_activities_and_stage_changes_newest_first(client, make):
    deal = make.deal(name="Fleet")
    make.activity(deal_id=deal["id"], description="First call")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"})
    make.activity(deal_id=deal["id"], description="Sent proposal")
    page = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert _descriptions(page) == ["Sent proposal", "new->proposal", "First call", "None->new"]
    assert page["next_cursor"] is None
    change = page["items"][1]
    assert change["kind"] == "stage_change"
    assert change["deal"] == {"id": deal["id"], "name": "Fleet"}


def test_contact_timeline(client, make):
    nadia = make.contact(first_name="Nadia", last_name="Kerr")
    deal = make.deal(contact_id=nadia["id"], name="Portal")
    make.activity(contact_id=nadia["id"], description="Intro")
    make.activity(deal_id=deal["id"], description="On the deal")
    page = client.get(f"/api/contacts/{nadia['id']}/timeline").json()
    assert _descriptions(page) == ["On the deal", "Intro"]
    assert page["items"][0]["deal"] == {"id": deal["id"], "name": "Portal"}
    assert page["items"][1]["deal"] is None


def test_organization_timeline_has_everything_once(client, make):
    org = make.org(name="Acme")
    nadia = make.contact(first_name="Nadia", last_name="Kerr", organization_id=org["id"])
    deal = make.deal(org["id"], contact_id=nadia["id"], name="Portal")
    other = make.deal(name="Elsewhere")
    make.activity(contact_id=nadia["id"], description="Contact only")
    make.activity(deal_id=deal["id"], description="Both")
    make.activity(deal_id=other["id"], description="Not ours")
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    page = client.get(f"/api/organizations/{org['id']}/timeline").json()
    assert _descriptions(page) == ["new->won", "Both", "Contact only", "None->new"]
    both = page["items"][1]
    assert both["contact"]["name"] == "Nadia Kerr"
    assert both["deal"]["name"] == "Portal"
    assert both["organization"] == {"id": org["id"], "name": "Acme"}


def test_cursor_paging_with_equal_timestamps_has_no_gaps_or_repeats(client, make, engine):
    contact = make.contact()
    same_time = datetime.combine(TODAY, datetime.min.time())
    with engine.begin() as conn:
        conn.execute(
            insert(activities),
            [
                {
                    "type": "note",
                    "contact_id": contact["id"],
                    "description": f"A{i}",
                    "occurred_at": same_time if i < 40 else same_time - timedelta(hours=i),
                }
                for i in range(75)
            ],
        )
    seen = []
    cursor = None
    pages = 0
    while True:
        params = {"before": cursor} if cursor else {}
        page = client.get(f"/api/contacts/{contact['id']}/timeline", params=params).json()
        pages += 1
        seen += [e["id"] for e in page["items"]]
        cursor = page["next_cursor"]
        if cursor is None:
            break
    assert pages == 3
    assert len(seen) == 75
    assert len(set(seen)) == 75


def test_each_entry_names_its_linked_record(client, make):
    nadia = make.contact(first_name="Nadia", last_name="Kerr")
    deal = make.deal(contact_id=nadia["id"], name="Portal")
    make.activity(deal_id=deal["id"], description="x")
    entry = client.get(f"/api/deals/{deal['id']}/timeline").json()["items"][0]
    assert entry["contact"] == {"id": nadia["id"], "name": "Nadia Kerr"}
    assert entry["deal"] == {"id": deal["id"], "name": "Portal"}


def test_bad_cursor_is_422_and_missing_record_404(client, make):
    deal = make.deal()
    assert (
        client.get(f"/api/deals/{deal['id']}/timeline", params={"before": "junk"}).status_code
        == 422
    )
    assert client.get("/api/deals/999/timeline").status_code == 404
    assert client.get("/api/contacts/999/timeline").status_code == 404
    assert client.get("/api/organizations/999/timeline").status_code == 404
