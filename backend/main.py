from .services import *
from fastapi import FastAPI, Request, Response, Depends, UploadFile, BackgroundTasks
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, EmailStr
from typing import Literal
from argon2.exceptions import VerifyMismatchError
from fpdf import FPDF
from starlette.concurrency import run_in_threadpool
from datetime import date
from urllib.parse import urlparse

app = FastAPI(
    title="CUP2EAT Store", docs_url="/api/docs", openapi_url="/api/openapi.json"
)
init()


@app.exception_handler(psycopg.Error)
def storage_error(request, exc):
    return JSONResponse({"detail": "Record conflict or invalid data"}, 409)


@app.exception_handler(httpx.HTTPError)
def service_error(request, exc):
    return JSONResponse({"detail": "External service unavailable"}, 503)


@app.exception_handler(ValueError)
def invalid(request, exc):
    return JSONResponse({"detail": "Check all fields"}, 400)


def limit(bucket, n):
    with connect() as c:
        count = one(
            c,
            "insert into attempts values(%s,1,now()+interval '1 minute') on conflict(bucket) do update set hits=case when attempts.expires<now() then 1 else attempts.hits+1 end,expires=case when attempts.expires<now() then excluded.expires else attempts.expires end returning hits",
            bucket,
        )["hits"]
    return count <= n


@app.middleware("http")
async def guard(r: Request, next):
    if r.method != "GET" and r.url.path != "/api/webhook":
        if int(r.headers.get("content-length", "0")) > (
            16000000 if r.url.path == "/api/upload" else 64000
        ):
            return JSONResponse({"detail": "Too large"}, 413)
        if r.headers.get("sec-fetch-site", "same-origin") not in [
            "same-origin",
            "none",
        ] or (
            r.headers.get("origin")
            and not demo
            and r.headers["origin"] != env("SITE_URL")
        ):
            return JSONResponse({"detail": "Origin rejected"}, 403)
        if not await run_in_threadpool(
            limit,
            r.client.host + ":" + r.url.path,
            10 if r.url.path == "/api/auth" else 90,
        ):
            return JSONResponse({"detail": "Please wait one minute"}, 429)
    response = await next(r)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


def db():
    with connect() as c:
        yield c


D = Depends(db, scope="function")


def user(r: Request, c, required=True):
    token = r.cookies.get("cup_session")
    u = {}
    if token:
        try:
            uid, v = sign.loads(token, salt="session", max_age=86400)
            u = one(
                c,
                "select id,email,role,version from users where id=%s and version=%s",
                uid,
                v,
            )
        except BadSignature:
            pass
    if required and not u:
        fail("Sign in first", 401)
    return u


@app.get("/api/catalog")
def store(c=D):
    return catalog(c)


@app.get("/api/pin/{pin}")
def pin(pin: str, c=D):
    return serviceable(settings(c), pin)


class Auth(BaseModel):
    action: Literal["login", "register", "forgot", "reset"]
    email: EmailStr
    password: str = Field("", max_length=128)
    token: str = ""


@app.post("/api/auth")
def auth(a: Auth, response: Response, bg: BackgroundTasks, c=D):
    email = str(a.email).lower()
    u = one(c, "select * from users where email=%s", email)
    if a.action == "forgot":
        if u:
            token = sign.dumps([u["id"], u["version"]], salt="reset")
            if demo and not env("SMTP_HOST"):
                import pathlib

                target = pathlib.Path(".local/reset")
                target.mkdir(parents=True, exist_ok=True)
                (target / (str(u["id"]) + ".txt")).write_text("/account?reset=" + token)
            bg.add_task(
                send,
                email,
                "Reset CUP2EAT password",
                env("SITE_URL", "http://localhost:3000") + "/account?reset=" + token,
            )
        return {
            "message": "If registered, a link will be sent when email is configured."
        }
    if len(a.password) < 10:
        fail("Use at least 10 characters")
    if a.action == "register":
        u = add(c, "users", email=email, password=ph.hash(a.password))
    elif a.action == "reset":
        uid, v = verify(a.token, "reset", 1800)
        if not u or uid != u["id"] or v != u["version"]:
            fail()
        u = one(
            c,
            "update users set password=%s,version=version+1 where id=%s and version=%s returning *",
            ph.hash(a.password),
            uid,
            v,
        )
        if not u:
            fail()
    else:
        if not u:
            fail("Invalid email or password")
        try:
            ph.verify(u["password"], a.password)
        except VerifyMismatchError:
            fail("Invalid email or password")
    response.set_cookie(
        "cup_session",
        sign.dumps([u["id"], u["version"]], salt="session"),
        max_age=86400,
        httponly=True,
        samesite="lax",
        secure=not demo,
    )
    return {"email": email}


@app.post("/api/logout")
def logout(r: Request, response: Response, c=D):
    u = user(r, c, False)
    if u:
        c.execute("update users set version=version+1 where id=%s", (u["id"],))
    response.delete_cookie("cup_session")
    return {}


@app.get("/api/me")
def profile(r: Request, c=D):
    u = user(r, c, False)
    if not u:
        return {}
    uid = u["id"]
    return dict(
        **u,
        name=one(c, "select name from customer_profiles where id=%s", uid).get(
            "name", ""
        ),
        addresses=rows(c, "select * from addresses where user_id=%s", uid),
        orders=[
            detail(c, o["id"])
            for o in rows(
                c, "select id from orders where user_id=%s order by id desc", uid
            )
        ],
        saved=[
            x["variant_id"]
            for x in rows(c, "select * from wishlists where user_id=%s", uid)
        ],
        cart=rows(
            c,
            "select variant_id id,qty from cart_items join carts on cart_id=id where user_id=%s",
            uid,
        ),
    )


class Address(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    mobile: str = Field(pattern=r"^[6-9]\d{9}$")
    street: str = Field(min_length=4, max_length=300)
    city: str = Field(min_length=2, max_length=100)
    state: str = Field(min_length=2, max_length=100)
    pin: str = Field(pattern="^[1-9][0-9]{5}$")


@app.post("/api/address")
def address(a: Address, r: Request, c=D):
    return add(c, "addresses", user_id=user(r, c)["id"], data=a.model_dump())


@app.post("/api/profile")
def update(data: dict, r: Request, c=D):
    uid = user(r, c)["id"]
    c.execute(
        "insert into customer_profiles values(%s,%s) on conflict(id) do update set name=excluded.name",
        (uid, str(data["name"])[:100]),
    )
    return {}


class Line(BaseModel):
    id: int
    qty: int = Field(ge=1, le=100)


class Cart(BaseModel):
    cart: list[Line] = Field(max_length=60)
    saved: list[int] = Field(default=[], max_length=200)
    code: str = ""


@app.post("/api/cart")
def cart(a: Cart, r: Request, c=D):
    uid = user(r, c)["id"]
    cid = one(
        c,
        "insert into carts(user_id) values(%s) on conflict(user_id) do update set user_id=excluded.user_id returning id",
        uid,
    )["id"]
    c.execute("delete from cart_items where cart_id=%s", (cid,))
    c.execute("delete from wishlists where user_id=%s", (uid,))
    for l in a.cart:
        add(c, "cart_items", cart_id=cid, variant_id=l.id, qty=l.qty)
    for id in set(a.saved):
        add(c, "wishlists", user_id=uid, variant_id=id)
    return {}


@app.post("/api/quote")
def total(a: Cart, c=D):
    return quote(c, a.cart, a.code)[0]


class Order(Cart):
    email: EmailStr
    shipping: Address
    billing: Address
    method: Literal["Demo", "COD", "Razorpay"]
    total: int


@app.post("/api/orders")
def order(a: Order, r: Request, bg: BackgroundTasks, c=D):
    s = settings(c)
    if (
        a.method == "Demo"
        and not demo
        or a.method == "COD"
        and s["cod"] != "yes"
        or a.method == "Razorpay"
        and not env("RAZORPAY_KEY_ID")
    ):
        fail("Payment unavailable")
    serviceable(s, a.shipping.pin)
    summary, items = quote(c, a.cart, a.code, True)
    if summary["total"] != a.total:
        fail("Price changed. Refresh checkout.")
    u = user(r, c, False)
    email = u.get("email", str(a.email))
    o = add(
        c,
        "orders",
        user_id=u.get("id"),
        email=email,
        shipping=a.shipping.model_dump(),
        billing=a.billing.model_dump(),
        summary=summary,
        total=a.total,
    )
    id = o["id"]
    for i in items:
        add(c, "order_items", order_id=id, **i)
        movement(c, i["variant_id"], -i["qty"], "Order " + str(id))
    gateway = None
    if u:
        c.execute(
            "delete from cart_items where cart_id in (select id from carts where user_id=%s)",
            (u["id"],),
        )
    if a.method == "Razorpay":
        gateway = razor(
            "orders", {"amount": a.total, "currency": "INR", "receipt": str(id)}
        )["id"]
    add(
        c,
        "payments",
        method=a.method,
        status="Simulated" if a.method == "Demo" else "Pending",
        order_id=id,
        gateway=gateway,
    )
    result = detail(c, id)
    result["key"] = env("RAZORPAY_KEY_ID")
    bg.add_task(
        send,
        email,
        "CUP2EAT order received",
        env("SITE_URL", "http://localhost:3000") + "/track?token=" + result["token"],
    )
    return result


@app.post("/api/verify")
def check(data: dict, c=D):
    gid = data.get("razorpay_order_id", "")
    pid = data.get("razorpay_payment_id", "")
    signature(
        env("RAZORPAY_KEY_SECRET"),
        (gid + "|" + pid).encode(),
        data.get("razorpay_signature", ""),
    )
    if not re.fullmatch("pay_[A-Za-z0-9]+", pid):
        fail()
    event = razor("payments/" + pid)
    if event["order_id"] != gid:
        fail()
    capture(c, event)
    return {}


@app.post("/api/webhook")
async def webhook(r: Request):
    body = await r.body()
    signature(
        env("RAZORPAY_WEBHOOK_SECRET"), body, r.headers.get("x-razorpay-signature", "")
    )
    event = json.loads(body)
    with connect() as c:
        if event["event"] == "payment.captured":
            capture(c, event["payload"]["payment"]["entity"])
        if event["event"] == "refund.processed":
            c.execute(
                "update refunds set status='Processed' where reference=%s",
                (event["payload"]["refund"]["entity"]["id"],),
            )
    return {"ok": True}


@app.get("/api/track/{token}")
def track(token: str, c=D):
    o = detail(c, verify(token, "order", 86400 * 90))
    if (
        not demo
        and o["awb"]
        and env("SHIPROCKET_EMAIL")
        and re.fullmatch(r"[\w-]+", o["awb"])
    ):
        o["live"] = (
            ship("courier/track/awb/" + o["awb"])
            .get("tracking_data", {})
            .get("shipment_track", [])
        )
    return o


@app.get("/api/invoice/{token}")
def invoice(token: str, c=D):
    o = detail(c, verify(token, "order", 86400 * 90))
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Helvetica", size=13)

    def line(t):
        pdf.multi_cell(
            180, 9, str(t).encode("latin1", "replace").decode("latin1"), new_x="LMARGIN"
        )

    line(("DEMO - " if demo else "") + "CUP2EAT / Invoice #" + str(o["id"]))
    line(o["created"])
    line(", ".join(o["billing"].values()))
    for i in o["items"]:
        line(f"{i['name']} x {i['qty']}   INR {i['qty'] * i['price'] / 100:.2f}")
    for k in ["subtotal", "discount", "shipping", "tax", "total"]:
        line(k.title() + " INR %.2f" % (o["summary"][k] / 100))
    line(o["payment"])
    return Response(
        bytes(pdf.output()),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=cup2eat-{o['id']}.pdf"},
    )


@app.post("/api/message")
def message(data: dict, r: Request, bg: BackgroundTasks, c=D):
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", str(data.get("Email", ""))):
        fail("Invalid email")
    if data.get("type") not in ["wholesale", "contact", "newsletter", "support"]:
        fail()
    if not all(isinstance(x, str) and len(x) <= 4000 for x in data.values()):
        fail()
    if data.get("type") == "wholesale":
        if (
            not all(
                str(data.get(k, "")).strip()
                for k in [
                    "Full Name",
                    "Business Name",
                    "Business Type",
                    "City",
                    "State",
                    "Required Quantity",
                ]
            )
            or not re.fullmatch("[1-9][0-9]{5}", data.get("PIN Code", ""))
            or not re.fullmatch("[6-9][0-9]{9}", data.get("Mobile Number", ""))
            or int(data["Required Quantity"]) < 1
        ):
            fail("Check your business details")
        item = add(c, "wholesale_enquiries", data=data)
    else:
        if (
            data.get("type") != "newsletter"
            and not str(data.get("Message", "")).strip()
        ):
            fail("Message required")
        item = add(
            c, "contact_messages", user_id=user(r, c, False).get("id"), data=data
        )
    if env("NOTIFY_EMAIL"):
        bg.add_task(send, env("NOTIFY_EMAIL"), "New CUP2EAT enquiry", json.dumps(data))
    return {"id": item["id"]}


class Review(BaseModel):
    item: int
    rating: int = Field(ge=1, le=5)
    name: str = Field(min_length=1, max_length=80)
    description: str = Field(min_length=4, max_length=2000)
    photo: str = ""
    video: str = ""


@app.post("/api/review")
def review(a: Review, r: Request, c=D):
    item = one(
        c,
        "select v.product_id from order_items i join orders o on i.order_id=o.id join product_variants v on v.id=i.variant_id where i.id=%s and o.user_id=%s and o.status='Delivered'",
        a.item,
        user(r, c)["id"],
    )
    for link in [a.video, a.photo]:
        if link and not link.startswith("https://"):
            fail("Use an HTTPS media URL")
    if not item:
        fail("Only delivered purchases can be reviewed")
    return add(
        c,
        "reviews",
        order_item_id=a.item,
        product_id=item["product_id"],
        **a.model_dump(exclude={"item"}),
    )


from .admin import panel, operate, order_action, allowed


@app.get("/api/admin")
def dashboard(r: Request, c=D):
    return panel(c, user(r, c))


@app.post("/api/admin/{table}/{id}")
def save(table: str, id: int, data: dict, r: Request, c=D):
    u = user(r, c)
    if table == "orders":
        return order_action(c, u, id, data.get("action", ""))
    return operate(c, u, table, id, data)


@app.post("/api/upload")
def upload(file: UploadFile, r: Request, c=D):
    import pathlib, cloudinary.uploader, io
    from PIL import Image

    u = user(r, c)
    if not set(allowed(c, u)) & {"media_gallery", "product_images"}:
        fail("Access denied", 403)
    b = file.file.read(16000001)
    if len(b) > 16000000:
        fail("Limit is 16 MB")
    if b[:4] == b"glTF":
        if int.from_bytes(b[8:12], "little") != len(b) or b[16:20] != b"JSON":
            fail()
        doc = json.loads(b[20 : 20 + int.from_bytes(b[12:16], "little")])
        if any("uri" in x for x in doc.get("buffers", []) + doc.get("images", [])):
            fail("Use self-contained GLB")
        ext = "glb"
    elif b[4:8] == b"ftyp" and b[8:12] in [b"isom", b"mp42", b"mp41", b"avc1"]:
        ext = "mp4"
    else:
        try:
            im = Image.open(io.BytesIO(b))
            if im.width * im.height > 20000000:
                fail()
            out = io.BytesIO()
            im.thumbnail((2048, 2048))
            im.save(out, "WEBP", quality=88)
            b = out.getvalue()
            ext = "webp"
        except Exception:
            fail("Use an image, GLB or MP4")
    name = secrets.token_hex(18) + "." + ext
    if env("CLOUDINARY_URL"):
        url = cloudinary.uploader.upload(
            b, resource_type="raw" if ext == "glb" else "auto", public_id=name
        )["secure_url"]
    else:
        directory = pathlib.Path(env("UPLOAD_DIR", ".local/media"))
        directory.mkdir(parents=True, exist_ok=True)
        (directory / name).write_bytes(b)
        url = "/api/media/" + name
    add(c, "audit_logs", user_id=u["id"], action="Upload " + name)
    return {"url": url}


@app.get("/api/media/{name}")
def media(name: str):
    import pathlib
    from fastapi.responses import FileResponse

    if not re.fullmatch(r"[0-9a-f]{36}\.(webp|glb|mp4)", name):
        fail()
    path = pathlib.Path(env("UPLOAD_DIR", ".local/media")) / name
    if not path.is_file():
        fail("Not found", 404)
    return FileResponse(path)
