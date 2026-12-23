"""Provision a new owner account interactively on the database host."""

from getpass import getpass
import pathlib, os
from email_validator import validate_email
from .db import connect, add, ph, init

if not os.getenv("DATABASE_URL"):
    os.environ["DATABASE_URL"] = (
        "postgresql://postgres:"
        + pathlib.Path(".local/dbpass").read_text()
        + "@127.0.0.1:55484/postgres"
    )
init()
email = validate_email(
    input("New administrator email: "), check_deliverability=False
).normalized.lower()
password = getpass("New password (14+ characters): ")
if len(password) < 14 or password != getpass("Confirm password: "):
    raise SystemExit("Passwords must match and be at least 14 characters")
with connect() as c:
    add(c, "users", role="Super Admin", email=email, password=ph.hash(password))
print("Account created. Sign in at /admin.")
