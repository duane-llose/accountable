"""The API answers only to local host names, so a web page that points its
own domain at 127.0.0.1 (DNS rebinding) can't read or change the data."""

import pytest
from accountable.main import host_name


@pytest.mark.parametrize(
    "host",
    [
        "127.0.0.1",
        "127.0.0.1:8000",
        "localhost",
        "localhost:5173",
        "LOCALHOST:8000",
        "[::1]",
        "[::1]:8000",
    ],
)
def test_local_hosts_are_answered(client, host):
    response = client.get("/api/meta", headers={"host": host})
    assert response.status_code == 200


@pytest.mark.parametrize(
    "host", ["evil.example", "evil.example:8000", "127.0.0.1.evil.example", "testserver", ""]
)
def test_other_hosts_are_refused(client, host):
    response = client.get("/api/contacts", headers={"host": host})
    assert response.status_code == 400
    assert response.json() == {"detail": "Accountable only answers on 127.0.0.1."}


def test_refused_before_any_change(client):
    response = client.post(
        "/api/organizations", json={"name": "Rebound"}, headers={"host": "evil.example"}
    )
    assert response.status_code == 400
    assert client.get("/api/organizations", params={"search": "Rebound"}).json()["total"] == 0


def test_host_name_drops_the_port():
    assert host_name("127.0.0.1:8000") == "127.0.0.1"
    assert host_name("[::1]:8000") == "[::1]"
    assert host_name(" Localhost ") == "localhost"
