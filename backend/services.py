from .db import *
import httpx, hmac, hashlib, json, smtplib, ssl, re
from email.message import EmailMessage
from itsdangerous import URLSafeTimedSerializer, BadSignature
import secrets

secret = env("SESSION_SECRET")
if not secret and demo:
    path = pathlib.Path(".local/session")
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        path.write_text(secrets.token_hex(36))
        path.chmod(0o600)
    secret = path.read_text()
secret = secret or ""
if len(secret) < 32:
    raise RuntimeError("Configure SESSION_SECRET")
sign = URLSafeTimedSerializer(secret)
if demo and env("RAZORPAY_KEY_ID", "").startswith("rzp_live"):
    raise RuntimeError("Use a test key")


def verify(token, salt, age=86400):
    try:
        return sign.loads(token, salt=salt, max_age=age)
    except BadSignature:
        fail("Invalid or expired link", 401)


def send(to, subject, body):
    if not env("SMTP_HOST"):
        return
    msg = EmailMessage()
    msg["From"] = env("SMTP_FROM")
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    with smtplib.SMTP(
        env("SMTP_HOST"), int(env("SMTP_PORT", "587")), timeout=10
    ) as server:
        server.starttls(context=ssl.create_default_context())
        server.login(env("SMTP_USER"), env("SMTP_PASSWORD"))
        server.send_message(msg)


def razor(path, data=None):
    r = httpx.request(
        "GET" if data is None else "POST",
        "https://api.razorpay.com/v1/" + path,
        auth=(env("RAZORPAY_KEY_ID"), env("RAZORPAY_KEY_SECRET")),
        json=data,
        timeout=12,
    )
    if not r.is_success:
        fail("Gateway request failed", 502)
    return r.json()


def signature(key, content, actual):
    if not key or not hmac.compare_digest(
        hmac.new(key.encode(), content, hashlib.sha256).hexdigest(), actual
    ):
        fail("Signature rejected", 403)


def capture(c, event):
    p = one(
        c,
        "select p.*,o.total from payments p join orders o on o.id=p.order_id where gateway=%s for update",
        event["order_id"],
    )
    if (
        not p
        or event["currency"] != "INR"
        or event["amount"] != p["total"]
        or event["status"] != "captured"
    ):
        fail("Capture pending or amount mismatch")
    if p["status"] != "Pending":
        return
    c.execute(
        "update payments set status='Paid',reference=%s where id=%s",
        (event["id"], p["id"]),
    )
    c.execute(
        "update orders set status='Confirmed' where id=%s and status='Pending'",
        (p["order_id"],),
    )


def ship(path, body=None):
    if not env("SHIPROCKET_EMAIL") or demo:
        fail("Shipping dispatch is unavailable in demo mode or without credentials")
    base = "https://apiv2.shiprocket.in/v1/external/"
    token = (
        httpx.post(
            base + "auth/login",
            json={
                "email": env("SHIPROCKET_EMAIL"),
                "password": env("SHIPROCKET_PASSWORD"),
            },
        )
        .json()
        .get("token")
    )
    if not token:
        fail("Shipping authentication failed", 502)
    r = httpx.request(
        "GET" if body is None else "POST",
        base + path,
        headers={"Authorization": "Bearer " + token},
        json=body,
    )
    if not r.is_success:
        fail("Shipping request failed", 502)
    return r.json()


def serviceable(s, pin):
    if not re.fullmatch("[1-9][0-9]{5}", pin):
        fail("Use a six-digit Indian PIN")
    if not demo and env("SHIPROCKET_EMAIL"):
        response = ship(
            "courier/serviceability/?pickup_postcode="
            + env("PICKUP_PIN", "")
            + "&delivery_postcode="
            + pin
            + "&weight="
            + env("SHIP_WEIGHT", "1")
            + "&cod=0"
        )
        if not response.get("data", {}).get("available_courier_companies"):
            fail("Delivery unavailable")
    elif not demo and pin not in s["pins"].replace(" ", "").split(","):
        fail("Delivery not confirmed for this PIN")
    return {
        "message": "Simulated availability" if demo else "Delivery available",
        "shipping": int(s["shipping"]),
    }


def quote(c, lines, code, lock=False):
    s = settings(c)
    if len(set(l.id for l in lines)) != len(lines):
        fail("Combine duplicate lines")
    if not shop(s) or not lines or len(lines) > 60:
        fail("Cart unavailable")
    items = []
    subtotal = 0
    for l in sorted(lines, key=lambda x: x.id):
        v = one(
            c,
            "select i.*,p.name,k.name pack,v.price from product_variants v join products p on v.product_id=p.id join pack_sizes k on v.pack_id=k.id join inventory i on i.id=v.id where v.id=%s and p.published and (p.verified or %s)"
            + (" for update of i" if lock else ""),
            l.id,
            demo,
        )
        if not v or not v["price"] or v["stock"] < l.qty:
            fail("Insufficient stock or product unavailable")
        subtotal += v["price"] * l.qty
        items.append(
            dict(
                variant_id=l.id,
                qty=l.qty,
                price=v["price"],
                name=v["name"] + " · " + v["pack"],
            )
        )
    percent = 0
    if code:
        coupon = one(
            c, "select * from coupons where enabled and code=%s", code.strip().upper()
        )
        if not coupon:
            fail("Invalid coupon")
        percent = coupon["percent"]
    discount = round(subtotal * percent / 100)
    shipping = int(s["shipping"])
    tax = round((subtotal - discount) * float(s["tax"]) / 100)
    return dict(
        subtotal=subtotal,
        discount=discount,
        tax=tax,
        shipping=shipping,
        total=subtotal - discount + tax + shipping,
    ), items


def movement(c, vid, delta, reason):
    c.execute("update inventory set stock=stock+%s where id=%s", (delta, vid))
    add(c, "stock_movements", variant_id=vid, delta=delta, reason=reason)


def detail(c, id):
    o = one(
        c,
        "select o.*,p.method,p.status payment,p.gateway,p.reference,s.tracking,s.awb,s.carrier from orders o join payments p on p.order_id=o.id left join shipments s on s.order_id=o.id where o.id=%s",
        id,
    )
    if not o:
        fail("Order not found", 404)
    o["items"] = rows(
        c,
        "select i.*,v.product_id from order_items i join product_variants v on v.id=i.variant_id where order_id=%s",
        id,
    )
    o["token"] = sign.dumps(id, salt="order")
    return o
