import logging

from accountable.main import create_app
from fastapi.testclient import TestClient


def test_unknown_route_is_404_with_detail(client):
    response = client.get("/api/nothing-here")
    assert response.status_code == 404
    assert response.json() == {"detail": "Not found."}


def test_missing_record_is_404_with_detail(client):
    response = client.get("/api/organizations/999")
    assert response.status_code == 404
    assert response.json() == {"detail": "Organization not found."}


def test_validation_error_names_each_field(client):
    response = client.post("/api/organizations", json={"name": ""})
    assert response.status_code == 422
    body = response.json()
    assert body["detail"] == "Check the fields marked below."
    assert set(body["errors"]) == {"name"}


def test_bad_query_parameter_is_422(client):
    response = client.get("/api/organizations", params={"page": "zero"})
    assert response.status_code == 422
    assert "page" in response.json()["errors"]


def test_unexpected_error_is_500_with_detail_and_is_logged(fixed_clock, db_file, caplog):
    app = create_app(db_file, seed_new=False)

    @app.get("/api/boom")
    def boom():
        raise RuntimeError("kaboom")

    with (
        TestClient(base_url="http://127.0.0.1", app=app, raise_server_exceptions=False) as client,
        caplog.at_level(logging.ERROR, logger="accountable"),
    ):
        response = client.get("/api/boom")
    assert response.status_code == 500
    assert response.json() == {"detail": "Something went wrong."}
    assert any("kaboom" in (r.exc_text or "") or r.exc_info for r in caplog.records)


def test_reset_route_absent_without_test_flag(client):
    assert client.post("/api/testing/reset").status_code == 404


def test_reset_route_present_with_test_flag(fixed_clock, db_file, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST", "1")
    app = create_app(db_file, seed_new=False)
    with TestClient(base_url="http://127.0.0.1", app=app) as client:
        assert client.post("/api/testing/reset").status_code == 204
