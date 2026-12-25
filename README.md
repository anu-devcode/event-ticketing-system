# Tiket

A local event ticketing demo using React, TypeScript, Django REST Framework and PostgreSQL.

## Run

Install Docker Desktop with Compose. From the project root, copy the example environment file only on first setup. Fill any empty values, use a fresh local Django secret, set POSTGRES_HOST=db and enable DJANGO_DEBUG=True for demo seeding.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

After editing .env, run these commands. Compose loads compose.override.yaml automatically for the frontend.

```sh
docker compose up -d --build
docker compose exec backend python manage.py migrate
docker compose exec backend python manage.py seed
docker compose exec backend python manage.py test -v 2
```

Open http://localhost:5173. New demo accounts share the local-only password `TiketDemo!2026`.

- **demo_attendee** — buy one ticket for a sample event. Try simulated failure first, then success. Open My tickets for the QR and code.
- **demo_staff** — select the same assigned event. Scan the QR with camera permission on localhost or paste the code. Submit twice to see the refusal.
- **demo_organizer** — open My events for sales and entry counts. For a new event, save a draft, publish and assign the numeric ID shown on the staff screen.

## Decisions

- PostgreSQL transactions lock the event during purchase so competing buyers cannot both take the final spot. Check-in locks the ticket and records its first use.
- Django sessions and CSRF keep browser authentication simple. Vite proxies /api to Django. The backend checks roles, ownership and staff assignments.
- One ticket per purchase keeps inventory simple. Payment is simulated. A QR holds only the ticket UUID so manual entry uses the same check. Times display in East Africa time and prices are in ETB.

## Limits

Local development servers only. No real charges, refunds, offline scanning or automated camera tests. The first valid scan wins if someone shares a QR. Refresh My events for updated counts. Staff assignment requires a numeric ID.

## First week, in priority order

1. Harden deployment with HTTPS, managed secrets, debug off and production servers to protect sessions and data.
2. Add database backups, a restore drill and error alerts to recover from failures.
3. Test simultaneous scans, purchases and permission boundaries in CI to catch regressions.
4. Run a venue trial on real phones to catch camera and connectivity problems before opening doors.

## Three months, in priority order

1. Add verified payment callbacks, idempotency and reconciliation before accepting money.
2. Add organization membership, staff revocation and audit history for accountable access across venues.
3. Load-test peak demand, tune queries and add monitoring to keep checkout and entry responsive.
4. Add refunds and ticket revocation to handle cancellations without admitting invalid tickets.
