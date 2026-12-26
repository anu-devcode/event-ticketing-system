# Tiket

Tiket handles event sales and admission in Addis Ababa. Organizers publish events and assign door staff. Attendees buy tickets through a simulated checkout. Staff scan a QR code or enter its code to admit the ticket holder once.

The React and TypeScript frontend talks to a Django REST Framework API backed by PostgreSQL. Prices are in Ethiopian birr (ETB). Times use East Africa Time (UTC+3).

## Run locally

Install Docker Desktop with Compose and start Docker. Run all commands from the project root.

1. Create a local `.env` using the variable names in `.env.example`. Fill in the database credentials, set `POSTGRES_HOST=db` and enable `DJANGO_DEBUG=True` for local seeding. Generate a secret once and paste the output into the Django secret key field. Keep `.env` out of Git.

   ```sh
   docker run --rm python:3.12-slim python -c "import secrets; print(secrets.token_urlsafe(50))"
   ```

2. Start the services, apply migrations and load the sample accounts and events.

   ```sh
   docker compose up -d --build
   docker compose exec backend python manage.py migrate
   docker compose exec backend python manage.py seed
   ```

3. Open [Tiket](http://localhost:5173). Sign in by username. Use separate browser profiles or sign out between roles.

| Role | Username | Password | Email |
| --- | --- | --- | --- |
| Organizer | `meron` | `meron1234` | meron@gmail.com |
| Attendee | `dawit` | `dawit1234` | dawit@gmail.com |
| Door staff | `selam` | `selam1234` | selam@gmail.com |

These credentials are for local testing only. The email addresses are placeholders. Keep outbound email disabled.

## Verify a ticket from purchase to entry

1. **Dawit** — Choose Addis Tech Summit. Try a failed payment and confirm no ticket appears. Complete a simulated payment and open **My tickets** to see the QR code and ticket code.
2. **Selam** — Select the same event. Allow camera access on localhost to scan the QR code, or paste the code. The first submission should approve entry and the second should report that the ticket was already used.
3. **Meron** — Refresh **My events** and check that sales and admissions each increased by one. To try a new event, save a draft, publish it and assign Selam by name.

Sample dates are relative to the day you seed in Addis Ababa. Meron owns the new events and Selam is assigned to them. Running `seed` again skips matching event titles for Meron and preserves existing passwords.

## Tests

Run the Django suite against a separate test database and check the frontend production build.

```sh
docker compose exec backend python manage.py test -v 2
docker compose exec frontend npm run build
```

Stop the services with `docker compose down`. The database volume persists.

## Design decisions

- **Inventory and admission.** Each purchase creates one ticket. PostgreSQL locks the event row during purchase so two buyers cannot claim the last place. Check-in locks the ticket row before recording its first use.
- **Access control.** Django sessions and CSRF protection support browser sign-in. Vite proxies `/api` to Django, where the API checks roles, ownership and event assignments.
- **Ticket codes.** The QR contains only the ticket UUID. Scanning and typing the code use the same validation path, so staff can continue if the camera fails.

## Limitations

Payments are simulated. Refunds and offline admission are unavailable. A shared QR admits whoever presents it first. Camera behavior requires manual testing. Organizer counts refresh on reload. Organizers share an active staff pool and assignments do not check schedule conflicts.

## Production priorities

### One week

1. Enforce HTTPS, disable debug mode and use managed secrets and production servers to protect sessions and credentials.
2. Automate backups, test a restore and configure error alerts to reduce downtime and data loss.
3. Add concurrent purchase, duplicate scan and role-access tests to CI to protect the last seat and prevent unauthorized entry.
4. Run a venue trial on real phones to identify camera and network problems before opening doors.

### Three months

1. Verify payment callbacks, handle retries idempotently and reconcile transactions before accepting real money.
2. Scope staff to organizations and add revocation and audit records so venues can control and review access.
3. Load-test peak sales and admission, tune slow queries and monitor latency to keep queues moving.
4. Link refunds to ticket revocation so canceled tickets cannot be used for entry.
