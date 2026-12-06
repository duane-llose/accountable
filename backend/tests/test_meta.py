def test_stages_in_order_with_probabilities(client):
    body = client.get("/api/meta").json()
    stages = [(s["key"], s["probability"]) for s in body["stages"]]
    assert stages == [
        ("new", 10),
        ("qualified", 25),
        ("proposal", 50),
        ("negotiation", 75),
        ("won", 100),
        ("lost", 0),
    ]
    assert [s["open"] for s in body["stages"]] == [True, True, True, True, False, False]


def test_statuses_activity_types_and_industries(client):
    body = client.get("/api/meta").json()
    assert [s["key"] for s in body["statuses"]] == ["lead", "qualified", "customer"]
    assert [t["key"] for t in body["activity_types"]] == ["note", "call", "email"]
    assert "Technology" in body["industries"]
    assert body["version"]
