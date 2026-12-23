# CUP2EAT

Next.js App Router, TypeScript, React, Tailwind, Motion, GSAP ScrollTrigger, Lenis, Three.js, React Three Fiber, Drei and Lucide. The backend uses FastAPI and PostgreSQL with psycopg transactions. The MIT starter license is retained in LICENSE. Fraunces and DM Sans are bundled locally via Fontsource. Generated product and step images are concept artwork. They do not show the founder or actual customers.

## Local development

Use Node 24 LTS or newer, npm, Python 3.14 and a POSIX shell. The helper runs an embedded local PostgreSQL instance for development only. A separate PostgreSQL deployment is supported below.

```sh
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.lock
node local.mjs
```

In a second terminal, run the following commands. The administrator command prompts privately for a new email and password. Use an email that has not been registered.

```sh
.venv/bin/python -m backend.owner
npm run dev -- --hostname 127.0.0.1
```

Open [Store](http://127.0.0.1:3000), [Admin](http://127.0.0.1:3000/admin) and [API documentation](http://127.0.0.1:8042/api/docs). The API runs on 8042 and PostgreSQL on 55484. Keep both processes running. The local helper stores its database, random secrets, password reset links and uploads in the ignored .local directory. Never publish this directory. To configure API variables locally use exported environment variables or `node --env-file=.env local.mjs`. Next.js reads .env independently.

The application starts in demo mode. The first migration seeds four concept products with six pack sizes each, illustrative 100 ml capacities and artificial checkout amounts in paise. Use DEMO10 to test discount calculations. Any syntactically valid Indian PIN is simulated. Demo payments have status Simulated. Never enter genuine payment data in this mode. A database marker prevents switching a demo database to production.

## Owner and staff workflow

Optional BUSINESS_ variables in .env.example seed private owner information on first startup only. For an existing database use Website settings. Keep contact approval disabled until the owner confirms the details.

* Register staff through /account, then assign roles under Users as Super Admin. The initial owner can alternatively be created on first launch with ADMIN_EMAIL and a 14+ character ADMIN_PASSWORD. Remove those values after provisioning. Sessions are invalidated on role change.
* Under Website settings, change approval fields to the literal value `yes` only after explicit owner approval. ContactsApproved controls business contacts including WhatsApp. StoryApproved controls founder, history and certificates. ClaimsApproved controls feature claims and badges. OffersApproved controls banners and live checkout pricing. The keys in the database start with a lowercase letter. Enter badges separated by vertical bars and milestones as one date|description per line. Use four pipe-separated lines for hero. Set heroImage to a URL. Keep the sample announcement free of offers.
* Add products with a unique lowercase slug. Set a capacity in ml and choose a flavour. Save ingredient, allergen, nutrition, storage and other verified text under Products. Upload images, 9:16 MP4 clips or self-contained GLB files through the media control, then paste each URL into the corresponding record. Use optimized GLBs centered on the origin, about 2.36 units high. The default viewer generates geometry procedurally. Replace demo images in Product images and select Published and Verified only once signed off. Clear Published to archive. Approve customer reviews only after checking authenticity, privacy and media rights.
* Create pack sizes and product variants. The variant price is for the entire pack, in integer paise. Inventory IDs equal variant IDs. Adjust pack counts separately when entering batches, expiry dates or damage. The dashboard logs adjustments and order movements. Configure shipping in paise, tax as a whole percent, pins as comma-separated six-digit codes and cod as yes if offered. Confirm those rules with the owner.
* Use Orders for state transitions. Set up Shiprocket before creating shipments or enter manual tracking in Shipments. Only captured Razorpay payments and collected COD count as paid. Reconcile refunds and pending payments against the provider. Cancelling an unshipped order releases stock. A cancellation does not automatically send money. Reconcile expired or abandoned payment reservations manually.
* Use Wholesale enquiries to edit stages and export CSV. Add notes and follow-up dates under Enquiry followups with the related enquiry. Newsletter and support requests appear in Contact messages.

## Deployment

Copy .env.example to .env and supply independent strong random hex values for POSTGRES_PASSWORD and SESSION_SECRET. For example run `openssl rand -hex 32` separately for each value. Set SITE_URL to the exact origin without a trailing slash. Keep secrets out of browser variables. Start an isolated demo with Docker Compose.

```sh
docker compose -p cupdemo up -d --build
docker compose -p cupdemo exec api python -m backend.owner
```

For live deployment use a separate environment and volume, DEMO_MODE=false and a different project name such as cupstore. Live migrations create unpublished products with no price and zero stock. The web port binds to loopback. Terminate HTTPS at a reverse proxy, restrict trusted forwarding headers, limit request body sizes and restrict public access to API docs. Keep PostgreSQL private and use a least-privilege application role in managed deployments. The sample Compose setup uses the bootstrap database owner.

For a managed PostgreSQL instance set DATABASE_URL to a PostgreSQL URI and run `.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8042`. Set API_ORIGIN to that private service origin at build and runtime, then run `npm run build` and `npm start`. Migrations in backend/migrations run transactionally on API startup. Add new numbered SQL files for schema changes. Keep UPLOAD_DIR persistent or configure Cloudinary. Serve the app through Next, which proxies /api to FastAPI.

## External services

* Razorpay uses server-created INR orders. Configure test key ID, secret and a separate webhook secret. Subscribe /api/webhook to payment.captured and refund.processed. Configure automatic capture. Check payment amount, currency, provider ID, refund delivery and replay handling in staging. See [checkout integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) and [webhook verification](https://razorpay.com/docs/webhooks/validate-test/).
* Shiprocket needs API email, password, pickup name, PIN, package weight in kilograms and dimensions in cm. Shipment creation is disabled in demo. Validate dimensions per order before dispatch. The quoted customer shipping charge is the configured flat fee. See [Shiprocket API documentation](https://apidocs.shiprocket.in/).
* Configure SMTP with STARTTLS for order and password reset emails. NOTIFY_EMAIL receives form alerts. Without SMTP, demo reset links are saved privately in .local/reset. Use a real mail provider in production. SMTP tasks are in-process and require monitoring for failures.
* Supply CLOUDINARY_URL on the API for hosted assets. Configure optional NEXT_PUBLIC_GA_ID and NEXT_PUBLIC_META_PIXEL before building to enable opt-in page analytics. Social cards use uploaded content only.

## Testing

```sh
npm run check
npm run build
.venv/bin/python -m pytest backend -q
node preview.cjs
.venv/bin/python -m backend.test_owner_browser
```

Run tests only with the local demo instance. Pytest creates and removes an isolated schema and requires a role with CREATE SCHEMA. Chrome tests expect locally installed Google Chrome, the active demo site on 127.0.0.1:3000 and a running local database. Set TEST_URL to use another loopback port. The storefront test creates a simulated order and sample enquiry and saves viewport screenshots to /tmp. The owner test creates a random temporary account and removes it on exit.

## Backup and recovery

For Docker, replace cupstore with your configured project name. Store dumps encrypted outside the application host. Back up local media volumes separately and enable provider backups on managed services.

```sh
docker compose -p cupstore exec -T db pg_dump -U postgres -Fc cup2eat > cup2eat.dump
docker compose -p cupstore exec -T db createdb -U postgres restore_check
docker compose -p cupstore exec -T db pg_restore -U postgres --exit-on-error -d restore_check < cup2eat.dump
```

Verify counts, order totals and media references on the restored database before any switch. Schedule backups and rehearse recovery before launch.

## Production readiness

- [ ] Verify business address, founder, badges, media permissions, food labels, prices, product capacity, serviceable PINs and availability.
- [ ] Approve policies, invoice format, tax rules, notifications and retention with the appropriate business advisers. The included PDF is a basic order invoice using Latin text.
- [ ] Replace concept imagery, upload genuine social content and review mobile product renders.
- [ ] Configure durable secrets, HTTPS, secure cookies, SMTP, database backups, private media administration, monitoring and edge rate limits.
- [ ] Exercise payment capture, repeat webhooks, interruptions, refund reconciliation, COD, fulfilment and tracking against provider staging accounts.
- [ ] Test a clean production database and Docker deployment, review server logs for sensitive data, load test, run accessibility and Lighthouse audits and validate on physical Android and iOS devices.

### Vercel frontend previews

Vercel cannot connect to FastAPI on a developer laptop via loopback. When VERCEL is set and API_ORIGIN is missing or points to localhost, the frontend builds a labelled demo with a bundled catalogue unless DEMO_MODE=false. Guest checkout stores a simulated receipt in the current browser tab. It collects no address, submits no order and accepts no payments. Admin, account access and enquiry submission require FastAPI. Run `TEST_URL=https://your-preview-host node test-preview.cjs` to check this mode in Chrome.

To connect a hosted store, deploy FastAPI with persistent PostgreSQL. Set API_ORIGIN in Vercel to the reachable HTTPS API origin without /api, set SITE_URL on both services to the exact public storefront origin, and rebuild. Set DEMO_MODE=false on both services for live operation with a dedicated production database. A configured API outage displays a retry screen and never switches a live store to simulated orders.
