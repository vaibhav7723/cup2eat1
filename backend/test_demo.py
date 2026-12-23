import os, secrets, pathlib, pytest
from fastapi.testclient import TestClient
import psycopg

if not os.getenv("DATABASE_URL"):
    os.environ["DATABASE_URL"] = (
        "postgresql://postgres:"
        + pathlib.Path(".local/dbpass").read_text()
        + "@127.0.0.1:55484/postgres"
    )
assert os.getenv("DEMO_MODE", "true") == "true"
schema = "test_" + secrets.token_hex(6)
with psycopg.connect(os.environ["DATABASE_URL"]) as db:
    db.execute("create schema " + schema)
os.environ["PGOPTIONS"] = "-c search_path=" + schema
for k in ["RAZORPAY_KEY_ID", "SMTP_HOST", "SHIPROCKET_EMAIL", "ADMIN_EMAIL"]:
    os.environ.pop(k, None)
os.environ["BUSINESS_WHATSAPP"] = "000000000000"
from .main import app, connect
from .services import capture, fail

client = TestClient(app)


@pytest.fixture(autouse=True, scope="session")
def cleanup():
    yield
    with connect() as c:
        c.execute("drop schema " + schema + " cascade")


def test_checkout():
    a = {"email": "buyer@example.com", "password": secrets.token_hex(15)}
    assert client.post("/api/auth", json=dict(a, action="register")).is_success
    assert client.get("/api/admin").status_code == 403
    assert client.get("/api/catalog").json()["settings"].get("phone") is None
    addr = dict(
        name="Test Customer",
        street="Test street",
        state="Delhi",
        pin="110001",
        city="Delhi",
        mobile="9000000000",
    )
    data = dict(
        email=a["email"],
        shipping=addr,
        billing=addr,
        method="Demo",
        cart=[dict(id=1, qty=2)],
        code="DEMO10",
        total=1,
    )
    assert client.post("/api/orders", json=data).status_code == 400
    data["total"] = client.post("/api/quote", json=data).json()["total"]
    assert data["total"] == 540
    order = client.post("/api/orders", json=data).json()
    assert order["payment"] == "Simulated"
    assert client.get("/api/invoice/" + order["token"]).content.startswith(b"%PDF")
    assert client.get("/api/track/bad").status_code == 401
    assert client.post("/api/webhook", json={}).status_code == 403
    assert client.post("/api/cart", json=data).is_success
    assert client.get("/api/me").json()["cart"] == data["cart"]
    assert (
        client.post(
            "/api/message", json={"type": "wholesale", "Email": "bad"}
        ).status_code
        == 400
    )
    assert client.post(
        "/api/message",
        json={
            "type": "wholesale",
            "Email": a["email"],
            "City": "City",
            "State": "State",
            "Business Type": "Hotels",
            "Business Name": "Example",
            "Full Name": "Test Buyer",
            "Mobile Number": addr["mobile"],
            "PIN Code": addr["pin"],
            "Required Quantity": "50",
        },
    ).is_success
    with connect() as c:
        c.execute("update users set role='Super Admin'")
    assert client.get("/api/admin").status_code == 200
    assert (
        client.post("/api/admin/orders/1", json={"action": "Delivered"}).status_code
        == 400
    )
    for s in ["Confirmed", "Processing", "Shipped", "Delivered"]:
        assert client.post("/api/admin/orders/1", json={"action": s}).is_success
    assert client.post(
        "/api/review",
        json={"item": 1, "name": "Test", "rating": 5, "description": "Test only"},
    ).is_success
    assert not client.get("/api/catalog").json()["reviews"]
    client.post("/api/logout", json={})
    assert client.get("/api/admin").status_code == 401


def test_admin_and_publishing():
    from .db import add, ph

    password = secrets.token_hex(16)
    email = "owner@example.com"
    with connect() as c:
        add(c, "users", email=email, role="Super Admin", password=ph.hash(password))
    assert client.post(
        "/api/auth", json=dict(action="login", email=email, password=password)
    ).is_success
    admin = client.get("/api/admin").json()
    assert "password" not in admin["users"]["rows"][0]
    gate = next(
        s for s in admin["website_settings"]["rows"] if s["key"] == "contactsApproved"
    )
    assert client.post(
        "/api/admin/website_settings/" + str(gate["id"]), json={"value": "yes"}
    ).is_success
    assert client.get("/api/catalog").json()["settings"]["whatsapp"].isdigit()
    product = dict(
        name="Future",
        slug="future",
        flavour="Future",
        capacity=100,
        published=False,
        verified=False,
        details={},
    )
    assert client.post("/api/admin/products/0", json=product).is_success
    assert all(
        p["slug"] != "future" for p in client.get("/api/catalog").json()["products"]
    )
    assert (
        client.post(
            "/api/admin/products/0", json=dict(product, slug="invalid slug")
        ).status_code
        == 400
    )
    assert (
        client.post(
            "/api/upload", files={"file": ("unsafe.svg", b"<svg/>")}
        ).status_code
        == 400
    )
    with connect() as c:
        c.execute("update users set role='Sales Executive' where email=%s", (email,))
    assert "payments" not in client.get("/api/admin").json()
    assert (
        client.post("/api/admin/website_settings/1", json={"value": "x"}).status_code
        == 403
    )
    client.post("/api/logout", json={})


def test_signed_capture(monkeypatch):
    import hashlib, hmac, json
    from .db import add

    with connect() as c:
        o = add(c, "orders", email="test@example.com", total=600)
        add(c, "payments", method="Razorpay", gateway="order_demo", order_id=o["id"])
    key = secrets.token_hex(28)
    monkeypatch.setenv("RAZORPAY_WEBHOOK_SECRET", key)

    def transmit(amount):
        body = json.dumps(
            {
                "event": "payment.captured",
                "payload": {
                    "payment": {
                        "entity": {
                            "id": "pay_demo",
                            "order_id": "order_demo",
                            "status": "captured",
                            "currency": "INR",
                            "amount": amount,
                        }
                    }
                },
            }
        ).encode()
        sig = hmac.new(key.encode(), body, hashlib.sha256).hexdigest()
        return client.post(
            "/api/webhook", content=body, headers={"x-razorpay-signature": sig}
        )

    assert transmit(100).status_code == 400
    assert transmit(600).is_success
    assert transmit(600).is_success
    with connect() as c:
        assert (
            c.execute(
                "select status from payments where reference='pay_demo'"
            ).fetchone()["status"]
            == "Paid"
        )


def test_concurrent_stock():
    from concurrent.futures import ThreadPoolExecutor

    with connect() as c:
        c.execute("update inventory set stock=1 where id=2")
    addr = dict(
        name="Demo tester",
        street="Example",
        state="Delhi",
        pin="110001",
        city="Delhi",
        mobile="9000000000",
    )
    data = dict(
        email="example@example.com",
        method="Demo",
        cart=[dict(id=2, qty=1)],
        total=600,
        shipping=addr,
        billing=addr,
    )

    def submit(_):
        return TestClient(app).post("/api/orders", json=data).status_code

    with ThreadPoolExecutor(2) as executor:
        assert sorted(executor.map(submit, [1, 2])) == [200, 400]
