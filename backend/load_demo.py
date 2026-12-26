"""Local demo setup. Read the sample event list from standard input."""
import json
import sys
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction

from events.models import Event, EventStaff


@transaction.atomic
def load():
    if not settings.DEBUG:
        raise RuntimeError("Local demo requires DEBUG=True.")

    rows = json.load(sys.stdin)
    accounts = {}
    for role in ("organizer", "staff", "attendee"):
        username = "demo_" + role
        email = username + "@example.com"
        user, created = get_user_model().objects.get_or_create(
            username=username, defaults={"role": role, "email": email}
        )
        if created:
            user.set_password("TiketDemo!2026")
            user.save(update_fields=["password"])
        elif user.role != role or user.email != email or not user.is_active:
            raise ValueError(f"Existing account conflict: {username}")
        accounts[role] = user

    zone = ZoneInfo("Africa/Addis_Ababa")
    today = datetime.now(zone).date()
    added = 0
    for row in rows:
        day = today + timedelta(days=row["days_from_today"])
        start = datetime.combine(day, time.fromisoformat(row["start_eat"]), zone)
        owner = accounts["organizer"]
        if Event.objects.filter(organizer=owner, title=row["title"]).exists():
            continue
        event = Event(
            organizer=owner, title=row["title"], location=row["location"],
            description=row["description"], ticket_price=row["ticket_price"],
            capacity=row["capacity"], status="published", start_time=start,
            end_time=start + timedelta(hours=row["duration_hours"]),
        )
        event.full_clean()
        event.save()
        EventStaff.objects.create(event=event, staff=accounts["staff"])
        added += 1
    print(f"Demo ready. Added {added} events. Existing events and passwords unchanged.")
