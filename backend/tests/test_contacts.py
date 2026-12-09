import pytest


def test_names_required(client):
    response = client.post("/api/contacts", json={"first_name": " ", "email": ""})
    assert response.status_code == 422
    assert set(response.json()["errors"]) == {"first_name", "last_name"}


def test_email_checked(client):
    response = client.post(
        "/api/contacts", json={"first_name": "A", "last_name": "B", "email": "not-an-email"}
    )
    assert response.status_code == 422
    assert response.json()["errors"] == {"email": "Enter a valid email address."}


def test_lead_by_default_and_organization_optional(client, make):
    contact = make.contact(first_name="Nadia", last_name="Kerr")
    assert contact["status"] == "lead"
    assert contact["organization"] is None
    assert contact["name"] == "Nadia Kerr"


def test_organization_must_exist(client):
    response = client.post(
        "/api/contacts", json={"first_name": "A", "last_name": "B", "organization_id": 99}
    )
    assert response.status_code == 422
    assert "organization_id" in response.json()["errors"]


def test_bad_status_rejected(client):
    response = client.post(
        "/api/contacts", json={"first_name": "A", "last_name": "B", "status": "vip"}
    )
    assert response.status_code == 422
    assert "status" in response.json()["errors"]


def test_read_update_with_deals(client, make):
    org = make.org(name="Acme")
    contact = make.contact(organization_id=org["id"], email="nadia@acme.example")
    make.deal(org["id"], contact_id=contact["id"], name="Portal")
    body = client.get(f"/api/contacts/{contact['id']}").json()
    assert body["organization"] == {"id": org["id"], "name": "Acme"}
    assert [d["name"] for d in body["deals"]] == ["Portal"]

    updated = client.patch(
        f"/api/contacts/{contact['id']}", json={"status": "customer", "organization_id": None}
    ).json()
    assert updated["status"] == "customer"
    assert updated["organization"] is None


def _names(client, **params):
    return [c["name"] for c in client.get("/api/contacts", params=params).json()["items"]]


def test_search_across_fields(client, make):
    org = make.org(name="Halberd Insurance")
    make.contact(
        first_name="Nadia", last_name="Kerr", email="nk@redfern.example", job_title="Head of IT"
    )
    make.contact(first_name="Tom", last_name="Okafor", job_title="Operations Director")
    make.contact(first_name="Daniel", last_name="Ferreira", organization_id=org["id"])

    assert _names(client, search="nadia") == ["Nadia Kerr"]
    assert _names(client, search="KERR") == ["Nadia Kerr"]
    assert _names(client, search="Nadia Kerr") == ["Nadia Kerr"]
    assert _names(client, search="redfern") == ["Nadia Kerr"]
    assert _names(client, search="director") == ["Tom Okafor"]
    assert _names(client, search="halberd") == ["Daniel Ferreira"]


def test_status_filter(client, make):
    make.contact(first_name="A", last_name="Lead", status="lead")
    make.contact(first_name="B", last_name="Qual", status="qualified")
    make.contact(first_name="C", last_name="Cust", status="customer")
    assert _names(client, status="qualified") == ["B Qual"]
    assert _names(client, status="customer") == ["C Cust"]
    assert len(_names(client)) == 3


def test_default_sort_by_name(client, make):
    make.contact(first_name="Zoe", last_name="Adams")
    make.contact(first_name="Amy", last_name="Zimmer")
    make.contact(first_name="Bob", last_name="adams")
    assert _names(client) == ["Bob adams", "Zoe Adams", "Amy Zimmer"]


@pytest.mark.parametrize("sort", ["name", "organization", "job_title", "status", "email", "phone"])
def test_sort_both_ways(client, make, sort):
    a = make.org(name="Alpha")
    b = make.org(name="Bravo")
    make.contact(
        first_name="A",
        last_name="One",
        organization_id=b["id"],
        job_title="Analyst",
        status="customer",
        email="c@x.example",
        phone="555-0003",
    )
    make.contact(
        first_name="B",
        last_name="Two",
        organization_id=a["id"],
        job_title="Buyer",
        status="lead",
        email="a@x.example",
        phone="555-0001",
    )
    make.contact(
        first_name="C",
        last_name="Three",
        job_title="Chief",
        status="qualified",
        email="b@x.example",
        phone="555-0002",
    )
    asc = _names(client, sort=sort, order="asc")
    desc = _names(client, sort=sort, order="desc")
    if sort == "organization":
        # The contact with no organization stays last both ways.
        assert asc == ["B Two", "A One", "C Three"]
        assert desc == ["A One", "B Two", "C Three"]
    else:
        assert desc == list(reversed(asc))
    if sort == "status":
        assert asc == ["B Two", "C Three", "A One"]


def test_picker_options(client, make):
    acme = make.org(name="Acme")
    other = make.org(name="Other")
    make.contact(first_name="Ann", last_name="Acme", organization_id=acme["id"])
    make.contact(first_name="Ola", last_name="Other", organization_id=other["id"])
    make.contact(first_name="Sol", last_name="Solo")
    names = [c["name"] for c in client.get("/api/search-options/contacts").json()]
    assert names == ["Ann Acme", "Ola Other", "Sol Solo"]
    at_acme = client.get(
        "/api/search-options/contacts", params={"organization_id": acme["id"]}
    ).json()
    assert [c["name"] for c in at_acme] == ["Ann Acme", "Sol Solo"]
    assert [
        o["name"]
        for o in client.get("/api/search-options/organizations", params={"q": "ac"}).json()
    ] == ["Acme"]
