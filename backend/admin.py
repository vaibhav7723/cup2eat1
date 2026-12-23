from .services import *
from psycopg import sql

readonly = {
    "orders",
    "order_items",
    "payments",
    "refunds",
    "audit_logs",
    "stock_movements",
    "contact_messages",
}
special = {
    "users": ["role"],
    "reviews": ["approved"],
    "website_settings": ["value"],
    "wholesale_enquiries": ["stage"],
}


def allowed(c, u):
    return (
        sorted(tables)
        if u["role"] == "Super Admin"
        else [
            i["resource"]
            for i in rows(
                c, "select resource from permissions where role=%s", u["role"]
            )
        ]
    )


def panel(c, u):
    resources = allowed(c, u)
    if not resources:
        fail("Administrator permission required", 403)
    result = {}
    for t in resources:
        columns = rows(
            c,
            "select column_name as name,data_type as type from information_schema.columns where table_schema=current_schema() and table_name=%s order by ordinal_position",
            t,
        )
        fields = [
            k
            for k in columns
            if k["name"] not in ("id", "created", "password", "version")
            and k["name"] in special.get(t, [k["name"]])
        ]
        result[t] = dict(
            fields=[] if t in readonly else fields,
            create=t not in special and t not in readonly and t != "inventory",
            rows=rows(
                c,
                "select "
                + ("id,email,role,created" if t == "users" else "*")
                + " from "
                + t
                + " order by id desc",
            ),
        )
    if "orders" in resources:
        result["orders"]["rows"] = [
            detail(c, o["id"]) for o in result["orders"]["rows"]
        ]
    return result


def operate(c, u, t, id, data):
    if t not in allowed(c, u) or t in readonly:
        fail("Access denied", 403)
    if not id and (t in special or t == "inventory"):
        fail()
    allowed_keys = {
        x["column_name"]
        for x in rows(
            c,
            "select column_name from information_schema.columns where table_schema=current_schema() and table_name=%s",
            t,
        )
    } - {"id", "created", "version", "password"}
    if not data or not set(data) <= allowed_keys.intersection(
        special.get(t, allowed_keys)
    ):
        fail()
    if (
        t == "shipments"
        and data.get("awb")
        and not re.fullmatch(r"[A-Za-z0-9_-]+", data["awb"])
    ):
        fail()
    if t in ["product_images", "media_gallery"] and not str(
        data.get("url", "")
    ).startswith(
        (
            "https://",
            "/api/media/",
            "/cup",
            "/chocolate",
            "/vanilla",
            "/elaichi",
            "/assorted",
        )
    ):
        fail("Use a media URL")
    if t == "users" and id == u["id"]:
        fail("Cannot change your own role")
    if t == "product_variants" and not demo and u["role"] != "Super Admin":
        fail("Only an owner can change live commercial terms", 403)
    if (
        t in ["banners", "coupons"]
        and u["role"] != "Super Admin"
        and (data.get("published") or data.get("enabled"))
    ):
        fail("Only an owner can activate offers", 403)
    if t == "products":
        if not re.fullmatch("[a-z0-9-]+", data.get("slug", "")) or not isinstance(
            data.get("details", {}), dict
        ):
            fail("Use a lowercase URL slug and JSON details")
        for k, v in data.get("details", {}).items():
            if not isinstance(v, str):
                fail("Use text fields in details")
        if data.get("details", {}).get("model") and not data["details"][
            "model"
        ].startswith(("/api/media/", "https://")):
            fail("Use a valid GLB URL")
        if u["role"] != "Super Admin" and (
            data.get("verified") or data.get("published") and not demo
        ):
            fail("Owner approval required")
    if t == "website_settings":
        key = one(c, "select key from website_settings where id=%s", id)["key"]
        if key in ("tax", "shipping") and (
            not data["value"].isdigit() or key == "tax" and int(data["value"]) > 100
        ):
            fail()
        if (
            key
            in ("maps", "instagram", "facebook", "linkedin", "youtube", "founderPhoto")
            and data["value"]
            and not data["value"].startswith("https://")
            and not (key == "founderPhoto" and data["value"].startswith("/api/media/"))
        ):
            fail("Use HTTPS")
        if key == "whatsapp" and not data["value"].isdigit():
            fail()
    if t == "inventory":
        old = one(c, "select stock from inventory where id=%s for update", id)["stock"]
        add(
            c,
            "stock_movements",
            variant_id=id,
            delta=int(data["stock"]) - old,
            reason="Adjustment",
        )
    if id:
        assignments = ",".join(k + "=%s" for k in data)
        if t == "users":
            assignments += ",version=version+1"
        c.execute(
            "update " + t + " set " + assignments + " where id=%s",
            tuple(Jsonb(v) if isinstance(v, dict) else v for v in data.values())
            + (id,),
        )
    else:
        id = add(c, t, **data)["id"]
        if t == "product_variants":
            add(c, "inventory", id=id, stock=0)
    add(c, "audit_logs", user_id=u["id"], action=f"Save {t} #{id}")
    return {"id": id}


def order_action(c, u, id, action):
    if "orders" not in allowed(c, u):
        fail("Access denied", 403)
    one(c, "select id from orders where id=%s for update", id)
    o = detail(c, id)
    if action == "Collect COD":
        if o["method"] != "COD" or o["status"] != "Delivered":
            fail()
        c.execute("update payments set status='Paid' where order_id=%s", (id,))
    elif action == "Refund":
        if o["payment"] not in ("Paid", "Simulated") or one(
            c, "select * from refunds where order_id=%s", id
        ):
            fail("No refundable payment")
        ref = (
            razor("payments/" + o["reference"] + "/refund", {"amount": o["total"]})
            if o["method"] == "Razorpay"
            else {}
        )
        add(
            c,
            "refunds",
            order_id=id,
            amount=o["total"],
            status=ref.get("status", "Simulated" if demo else "Manual payout required"),
            reference=ref.get("id"),
        )
    elif action == "Shiprocket":
        if o["status"] != "Processing" or one(
            c, "select * from shipments where order_id=%s", id
        ):
            fail()
        if not all(env("SHIP_" + k) for k in ("LENGTH", "HEIGHT", "WEIGHT", "WIDTH")):
            fail("Configure shipping dimensions")
        a = o["shipping"]
        payload = dict(
            order_id=str(id),
            order_date=o["created"].strftime("%Y-%m-%d %H:%M"),
            pickup_location=env("PICKUP_LOCATION"),
            billing_customer_name=a["name"],
            billing_last_name="",
            billing_address=a["street"],
            billing_city=a["city"],
            billing_pincode=a["pin"],
            billing_state=a["state"],
            billing_country="India",
            billing_email=o["email"],
            billing_phone=a["mobile"],
            shipping_is_billing=True,
            order_items=[
                dict(
                    name=i["name"],
                    sku=str(i["variant_id"]),
                    units=i["qty"],
                    selling_price=i["price"] / 100,
                )
                for i in o["items"]
            ],
            payment_method="COD" if o["method"] == "COD" else "Prepaid",
            sub_total=o["total"] / 100,
            **{
                k: float(env("SHIP_" + k.upper()))
                for k in ["length", "width", "height", "weight"]
            },
        )
        result = ship("orders/create/adhoc", payload)
        add(
            c,
            "shipments",
            order_id=id,
            carrier="Shiprocket",
            awb=result.get("awb_code"),
            tracking=str(result["shipment_id"]),
        )
    else:
        stages = ["Pending", "Confirmed", "Processing", "Shipped", "Delivered"]
        if o["status"] not in stages[:-1]:
            fail()
        if action == "Cancelled" and o["status"] != "Shipped":
            for i in o["items"]:
                movement(c, i["variant_id"], i["qty"], "Cancel " + str(id))
        elif (
            action != stages[stages.index(o["status"]) + 1]
            or o["method"] == "Razorpay"
            and o["payment"] != "Paid"
        ):
            fail("Invalid order transition")
        c.execute("update orders set status=%s where id=%s", (action, id))
    add(c, "audit_logs", user_id=u["id"], action=action + " #" + str(id))
    return detail(c, id)
