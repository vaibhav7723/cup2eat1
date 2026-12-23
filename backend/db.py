import os, psycopg, pathlib
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from argon2 import PasswordHasher
from fastapi import HTTPException

env = os.getenv
demo = env("DEMO_MODE", "true") == "true"
ph = PasswordHasher()


def fail(message="Check your entries", code=400):
    raise HTTPException(code, message)


def connect():
    return psycopg.connect(
        env("DATABASE_URL", "").replace("postgresql+psycopg:", "postgresql:"),
        row_factory=dict_row,
    )


def rows(c, q, *args):
    return c.execute(q, args).fetchall()


def one(c, q, *args):
    return c.execute(q, args).fetchone() or {}


def add(c, t, **kw):
    fields = ",".join(kw)
    params = ",".join(["%s"] * len(kw))
    return one(
        c,
        f"insert into {t} ({fields}) values ({params}) returning *",
        *[Jsonb(v) if isinstance(v, (dict, list)) else v for v in kw.values()],
    )


groups = {
    "Product Manager": "products flavours categories pack_sizes product_variants inventory inventory_batches stock_movements product_images coupons",
    "Order Manager": "orders order_items shipments refunds payments contact_messages",
    "Sales Executive": "wholesale_enquiries enquiry_followups contact_messages",
    "Content Manager": "media_gallery banners blog_posts faqs reviews",
}
tables = set(" ".join(groups.values()).split()) | {
    "users",
    "website_settings",
    "audit_logs",
}


def init():
    with connect() as c:
        c.execute("select pg_advisory_xact_lock(23561)")
        c.execute("create table if not exists migrations(name text primary key)")
        for file in sorted(
            pathlib.Path(__file__).with_name("migrations").glob("*.sql")
        ):
            if one(c, "select * from migrations where name=%s", file.name):
                continue
            c.execute(file.read_text())
            add(c, "migrations", name=file.name)
        if not one(c, "select * from environment"):
            add(c, "environment", demo=demo)
            for role, resources in groups.items():
                for t in resources.split():
                    add(c, "permissions", role=role, resource=t)
            for key, value in dict(
                founder=env("BUSINESS_FOUNDER", ""),
                address=env("BUSINESS_ADDRESS", ""),
                phone=env("BUSINESS_PHONE", ""),
                whatsapp=env("BUSINESS_WHATSAPP", ""),
                instagram=env("BUSINESS_INSTAGRAM", ""),
                facebook="",
                linkedin="",
                youtube="",
                email="",
                maps="",
                contactsApproved="no",
                offersApproved="no",
                storyApproved="no",
                founderPhoto="",
                journey="",
                mission="",
                vision="",
                goals="",
                milestones="",
                certificates="",
                shipping="0",
                tax="0",
                cod="no",
                hero="WHY JUST|DRINK IT,|WHEN YOU CAN|EAT IT?",
                intro="Meet the delicious edible cup that makes every sip a little more exciting. Enjoy your favourite drink, then enjoy the cup too.",
                cream="#FFF8E7",
                brown="#492719",
                green="#789A55",
                privacy="",
                refund="",
                terms="",
                delivery="",
                pins="",
            ).items():
                add(c, "website_settings", key=key, value=value)
            for name, units in [
                ("Trial Pack", 3),
                ("Pack of 6", 6),
                ("Pack of 12", 12),
                ("Pack of 24", 24),
                ("Pack of 50", 50),
                ("Wholesale Carton", 100),
            ]:
                add(c, "pack_sizes", name=name, units=units)
            for i, (slug, desc) in enumerate(
                zip(
                    ["chocolate", "vanilla", "elaichi", "assorted"],
                    [
                        "Rich cocoa goodness with a satisfying crunch.",
                        "Light, sweet and beautifully balanced.",
                        "A familiar Indian flavour made for chai lovers.",
                        "Discover all three flavours.",
                    ],
                )
            ):
                f = add(c, "flavours", name=slug.title())
                p = add(
                    c,
                    "products",
                    name=slug.title() + (" Edible Cup" if i < 3 else " Flavour Box"),
                    slug=slug,
                    flavour=slug.title(),
                    flavour_id=f["id"],
                    capacity=100,
                    description=desc,
                    published=demo,
                )
                for image in [slug, "cup"]:
                    add(
                        c,
                        "product_images",
                        product_id=p["id"],
                        url="/" + image + ".webp",
                    )
                for pack in rows(c, "select * from pack_sizes"):
                    v = add(
                        c,
                        "product_variants",
                        product_id=p["id"],
                        pack_id=pack["id"],
                        price=(100 + i * 10) * pack["units"] if demo else None,
                    )
                    add(c, "inventory", id=v["id"], stock=30 if demo else 0)
            if demo:
                add(c, "coupons", code="DEMO10", percent=10, enabled=True)
        if one(c, "select demo from environment")["demo"] != demo:
            raise RuntimeError("Separate demo and production databases required")
        if env("ADMIN_EMAIL") and len(env("ADMIN_PASSWORD", "")) >= 14:
            c.execute(
                "insert into users(email,password,role) values(%s,%s,'Super Admin') on conflict do nothing",
                (env("ADMIN_EMAIL").lower(), ph.hash(env("ADMIN_PASSWORD"))),
            )


def settings(c):
    return {r["key"]: r["value"] for r in rows(c, "select * from website_settings")}


def shop(s):
    return demo or s["offersApproved"] == "yes"


def catalog(c):
    s = settings(c)
    public = {
        k: s[k]
        for k in "heroImage announcement claimsApproved hero intro brown cream green delivery privacy refund terms".split()
    }
    if s["claimsApproved"] == "yes":
        public["badges"] = s.get("badges", "")
    if s["contactsApproved"] == "yes":
        public.update(
            {
                k: s[k]
                for k in "phone email maps address instagram facebook linkedin youtube whatsapp".split()
            }
        )
    if s["storyApproved"] == "yes":
        public.update(
            {
                k: s[k]
                for k in "founder founderPhoto journey mission vision goals milestones certificates".split()
            }
        )
    products = rows(
        c,
        "select * from products where published and (verified or %s) order by id",
        demo,
    )
    for p in products:
        if not p["verified"]:
            p["details"] = {}
        p["images"] = [
            r["url"]
            for r in rows(
                c,
                "select url from product_images where product_id=%s order by id",
                p["id"],
            )
        ]
        p["variants"] = (
            rows(
                c,
                "select v.id,v.price,k.name,k.units,i.stock from product_variants v join pack_sizes k on k.id=v.pack_id join inventory i on v.id=i.id where product_id=%s and price>0 order by units",
                p["id"],
            )
            if shop(s)
            else []
        )
    out = dict(
        settings=public,
        demo=demo,
        products=products,
        cod=s["cod"] == "yes",
        gateway=bool(env("RAZORPAY_KEY_ID") and env("RAZORPAY_KEY_SECRET")),
        reviews=rows(c, "select * from reviews where approved order by id desc"),
    )
    for t in ["media_gallery", "blog_posts", "faqs", "banners"]:
        out[t] = (
            rows(c, "select * from " + t + " where published order by id")
            if t != "banners" or s["offersApproved"] == "yes"
            else []
        )
    return out
