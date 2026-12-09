import pytest


def test_create_read_update(client):
    created = client.post(
        "/api/organizations",
        json={
            "name": "  Larchmont Freight ",
            "website": "larchmont.example",
            "industry": "Logistics",
            "notes": "",
        },
    )
    assert created.status_code == 201
    body = created.json()
    assert body["name"] == "Larchmont Freight"
    assert body["notes"] is None
    assert body["contacts"] == [] and body["deals"] == []

    updated = client.patch(f"/api/organizations/{body['id']}", json={"industry": "Transport"})
    assert updated.status_code == 200
    assert updated.json()["industry"] == "Transport"
    assert updated.json()["name"] == "Larchmont Freight"

    assert client.get(f"/api/organizations/{body['id']}").json()["industry"] == "Transport"


def test_read_includes_contacts_and_deals(client, make):
    org = make.org(name="Acme")
    make.contact(first_name="Nadia", last_name="Kerr", organization_id=org["id"])
    make.deal(org["id"], name="Patient portal")
    body = client.get(f"/api/organizations/{org['id']}").json()
    assert [c["name"] for c in body["contacts"]] == ["Nadia Kerr"]
    assert [d["name"] for d in body["deals"]] == ["Patient portal"]


def test_missing_is_404(client):
    assert client.get("/api/organizations/42").status_code == 404
    assert client.patch("/api/organizations/42", json={"name": "x"}).status_code == 404
    assert client.delete("/api/organizations/42").status_code == 404


@pytest.mark.parametrize("body", [{}, {"name": ""}, {"name": "   "}])
def test_name_required(client, body):
    response = client.post("/api/organizations", json=body)
    assert response.status_code == 422
    assert "name" in response.json()["errors"]


def test_update_cannot_clear_name(client, make):
    org = make.org()
    response = client.patch(f"/api/organizations/{org['id']}", json={"name": None})
    assert response.status_code == 422
    assert "name" in response.json()["errors"]


def test_list_columns_with_counts_and_open_pipeline(client, make):
    org = make.org(name="Acme", industry="Retail", website="acme.example")
    make.contact(organization_id=org["id"])
    make.contact(organization_id=org["id"])
    make.deal(org["id"], value_cents=1_000_000, stage="new")
    make.deal(org["id"], value_cents=2_500_000, stage="proposal")
    make.deal(org["id"], value_cents=9_900_000, stage="won")
    row = client.get("/api/organizations").json()["items"][0]
    assert row == {
        "id": org["id"],
        "name": "Acme",
        "website": "acme.example",
        "industry": "Retail",
        "contact_count": 2,
        "open_deal_count": 2,
        "open_pipeline_cents": 3_500_000,
    }


def test_search_is_partial_and_ignores_case(client, make):
    make.org(name="Larchmont Freight", website="larchmont.example", industry="Logistics")
    make.org(name="Halberd Insurance", website="halberd.example", industry="Financial services")
    make.org(name="Tessaly Foods", website="tessaly.example", industry="Retail")

    def names(term):
        return [
            o["name"]
            for o in client.get("/api/organizations", params={"search": term}).json()["items"]
        ]

    assert names("LARCH") == ["Larchmont Freight"]
    assert names("halberd.ex") == ["Halberd Insurance"]
    assert names("financial") == ["Halberd Insurance"]
    assert names("e") == ["Halberd Insurance", "Larchmont Freight", "Tessaly Foods"]
    assert names("nothing like this") == []


def test_search_treats_wildcards_as_text(client, make):
    make.org(name="100% Organic")
    make.org(name="Plain")
    items = client.get("/api/organizations", params={"search": "%"}).json()["items"]
    assert [o["name"] for o in items] == ["100% Organic"]


@pytest.mark.parametrize(
    ("sort", "key"),
    [
        ("name", "name"),
        ("industry", "industry"),
        ("website", "website"),
        ("contacts", "contact_count"),
        ("open_deals", "open_deal_count"),
        ("open_pipeline", "open_pipeline_cents"),
    ],
)
def test_sort_every_column_both_ways(client, make, sort, key):
    a = make.org(name="Alpha", industry="Retail", website="c.example")
    b = make.org(name="bravo", industry="Logistics", website="a.example")
    c = make.org(name="Charlie", industry="Technology", website="b.example")
    for _ in range(2):
        make.contact(organization_id=b["id"])
    make.contact(organization_id=c["id"])
    make.deal(a["id"], value_cents=500_000)
    make.deal(a["id"], value_cents=500_000)
    make.deal(a["id"], value_cents=500_000)
    make.deal(c["id"], value_cents=200_000)

    asc = client.get("/api/organizations", params={"sort": sort, "order": "asc"}).json()["items"]
    desc = client.get("/api/organizations", params={"sort": sort, "order": "desc"}).json()["items"]
    values = [row[key] for row in asc]
    normalized = [v.lower() if isinstance(v, str) else v for v in values]
    assert normalized == sorted(normalized)
    assert [row[key] for row in desc] == list(reversed(values))


def test_default_sort_is_name_ignoring_case(client, make):
    for name in ["delta", "Alpha", "charlie", "Bravo"]:
        make.org(name=name)
    items = client.get("/api/organizations").json()["items"]
    assert [o["name"] for o in items] == ["Alpha", "Bravo", "charlie", "delta"]


def test_unknown_sort_is_422(client):
    assert client.get("/api/organizations", params={"sort": "nope"}).status_code == 422


def test_fifty_a_page_with_total(client, engine):
    from accountable.db import organizations
    from sqlalchemy import insert

    with engine.begin() as conn:
        conn.execute(insert(organizations), [{"name": f"Org {i:03d}"} for i in range(120)])
    first = client.get("/api/organizations").json()
    assert first["total"] == 120 and first["page"] == 1 and first["page_size"] == 50
    assert len(first["items"]) == 50
    assert first["items"][0]["name"] == "Org 000"
    third = client.get("/api/organizations", params={"page": 3}).json()
    assert len(third["items"]) == 20
    assert third["items"][0]["name"] == "Org 100"
    searched = client.get("/api/organizations", params={"search": "11"}).json()
    assert searched["total"] == 11
