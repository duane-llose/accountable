"""The delete rules (R15, R16): what happens to linked records, the impact
counts that the warning shows, and that each delete is all-or-nothing."""

import pytest
from accountable.db import activities, contacts, deals, organizations, stage_changes
from accountable.services import cleanup
from sqlalchemy import func, select


def _count(engine, table, *where):
    with engine.connect() as conn:
        query = select(func.count()).select_from(table)
        if where:
            query = query.where(*where)
        return conn.execute(query).scalar_one()


@pytest.fixture
def world(make):
    """An organization with two contacts and two deals, an outside contact,
    and activities linked in every way that matters."""
    org = make.org(name="Larchmont Freight")
    nadia = make.contact(first_name="Nadia", last_name="Kerr", organization_id=org["id"])
    tom = make.contact(first_name="Tom", last_name="Okafor", organization_id=org["id"])
    outsider = make.contact(first_name="Out", last_name="Sider")
    deal_a = make.deal(org["id"], name="Fleet tracking", contact_id=nadia["id"])
    deal_b = make.deal(org["id"], name="Route planning")
    other_org = make.org(name="Other")
    other_deal = make.deal(other_org["id"], name="Other deal", contact_id=tom["id"])
    # Activities logged on deal A link Nadia automatically; deal B has no
    # main contact, so activities logged on it are linked only to it.
    acts = {
        "a_with_nadia": make.activity(deal_id=deal_a["id"]),
        "b_only_1": make.activity(deal_id=deal_b["id"]),
        "b_only_2": make.activity(deal_id=deal_b["id"]),
        "nadia_only": make.activity(contact_id=nadia["id"]),
        "tom_only": make.activity(contact_id=tom["id"]),
        "tom_other_deal": make.activity(contact_id=tom["id"], deal_id=other_deal["id"]),
        "outsider_b": make.activity(contact_id=outsider["id"], deal_id=deal_b["id"]),
        "other_deal_only": make.activity(deal_id=other_deal["id"], contact_id=None),
    }
    return {
        "org": org,
        "nadia": nadia,
        "tom": tom,
        "outsider": outsider,
        "deal_a": deal_a,
        "deal_b": deal_b,
        "other_deal": other_deal,
        "acts": acts,
    }


def _exists(client, kind, record):
    return client.get(f"/api/{kind}/{record['id']}").status_code == 200


def test_organization_delete(client, engine, world):
    impact = client.get(f"/api/organizations/{world['org']['id']}/delete-impact").json()
    assert impact == {"contacts": 2, "deals": 2, "activities": 2}

    assert client.delete(f"/api/organizations/{world['org']['id']}").status_code == 204

    assert not _exists(client, "organizations", world["org"])
    nadia = client.get(f"/api/contacts/{world['nadia']['id']}").json()
    assert nadia["organization"] is None
    assert _exists(client, "contacts", world["tom"])
    assert not _exists(client, "deals", world["deal_a"])
    assert not _exists(client, "deals", world["deal_b"])
    assert (
        _count(
            engine,
            stage_changes,
            stage_changes.c.deal_id.in_([world["deal_a"]["id"], world["deal_b"]["id"]]),
        )
        == 0
    )

    acts = world["acts"]
    assert not _exists(client, "activities", acts["b_only_1"])
    assert not _exists(client, "activities", acts["b_only_2"])
    kept = client.get(f"/api/activities/{acts['a_with_nadia']['id']}").json()
    assert kept["deal"] is None and kept["contact"]["id"] == world["nadia"]["id"]
    assert client.get(f"/api/activities/{acts['outsider_b']['id']}").json()["deal"] is None
    for name in ("nadia_only", "tom_only", "tom_other_deal", "other_deal_only"):
        assert _exists(client, "activities", acts[name])
    assert _count(engine, activities) == 6
    assert impact["activities"] == 8 - 6


def test_contact_delete(client, engine, world):
    impact = client.get(f"/api/contacts/{world['tom']['id']}/delete-impact").json()
    assert impact == {"contacts": 0, "deals": 1, "activities": 1}

    assert client.delete(f"/api/contacts/{world['tom']['id']}").status_code == 204

    other_deal = client.get(f"/api/deals/{world['other_deal']['id']}").json()
    assert other_deal["contact"] is None
    acts = world["acts"]
    assert not _exists(client, "activities", acts["tom_only"])
    shared = client.get(f"/api/activities/{acts['tom_other_deal']['id']}").json()
    assert shared["contact"] is None and shared["deal"]["id"] == world["other_deal"]["id"]
    assert _count(engine, activities) == 7


def test_deal_delete(client, engine, world):
    impact = client.get(f"/api/deals/{world['deal_b']['id']}/delete-impact").json()
    assert impact == {"contacts": 0, "deals": 0, "activities": 2}

    assert client.delete(f"/api/deals/{world['deal_b']['id']}").status_code == 204

    acts = world["acts"]
    assert not _exists(client, "activities", acts["b_only_1"])
    assert not _exists(client, "activities", acts["b_only_2"])
    shared = client.get(f"/api/activities/{acts['outsider_b']['id']}").json()
    assert shared["deal"] is None and shared["contact"]["id"] == world["outsider"]["id"]
    assert _count(engine, stage_changes, stage_changes.c.deal_id == world["deal_b"]["id"]) == 0
    assert _count(engine, activities) == 6


def test_activity_delete(client, engine, world):
    act = world["acts"]["nadia_only"]
    assert client.delete(f"/api/activities/{act['id']}").status_code == 204
    assert _count(engine, activities) == 7


def test_impact_of_missing_record_is_404(client):
    for kind in ("organizations", "contacts", "deals"):
        assert client.get(f"/api/{kind}/77/delete-impact").status_code == 404


def _snapshot(engine):
    return {
        t.name: _count(engine, t)
        for t in (organizations, contacts, deals, activities, stage_changes)
    }


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals"])
def test_failure_mid_delete_changes_nothing(client, engine, world, monkeypatch, kind):
    before = _snapshot(engine)
    real = cleanup.delete_orphans

    def delete_then_fail(*args, **kwargs):
        real(*args, **kwargs)
        raise RuntimeError("disk on fire")

    monkeypatch.setattr(cleanup, "delete_orphans", delete_then_fail)
    record = {"organizations": world["org"], "contacts": world["tom"], "deals": world["deal_b"]}[
        kind
    ]
    response = client.delete(f"/api/{kind}/{record['id']}")
    assert response.status_code == 500
    assert _snapshot(engine) == before
