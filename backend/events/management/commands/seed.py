import json
from datetime import datetime, time, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Q

from events.models import Event, EventStaff


EVENTS = Path(__file__).resolve().parents[2] / "data" / "events.json"
ZONE = ZoneInfo("Africa/Addis_Ababa")


def account(name, role):
    User = get_user_model()
    username = name.lower()
    email = f"{username}@gmail.com"
    matches = User.objects.filter(Q(username__iexact=username) | Q(email__iexact=email))
    if not matches.exists():
        return User.objects.create_user(
            username=username, first_name=name, email=email,
            password=f"{username}1234", role=role,
        )

    user = matches.first()
    if (
        matches.count() != 1 or user.username != username or user.email != email
        or user.role != role or not user.is_active or user.is_superuser
        or user.is_staff or not user.check_password(f"{username}1234")
    ):
        raise CommandError(f"Existing account conflicts with {username}. No changes saved.")
    return user


class Command(BaseCommand):
    help = "Create local test accounts, upcoming events and door assignments."

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("Seeding requires DJANGO_DEBUG=True in local development.")

        organizer = account("Meron", "organizer")
        staff = account("Selam", "staff")
        account("Dawit", "attendee")
        today = datetime.now(ZONE).date()
        added = 0
        for row in json.loads(EVENTS.read_text(encoding="utf-8-sig")):
            if Event.objects.filter(organizer=organizer, title=row["title"]).exists():
                continue
            day = today + timedelta(days=row["days_from_today"])
            start = datetime.combine(day, time.fromisoformat(row["start_eat"]), ZONE)
            event = Event(
                organizer=organizer,
                title=row["title"],
                location=row["location"],
                description=row["description"],
                ticket_price=row["ticket_price"],
                capacity=row["capacity"],
                status="published",
                start_time=start,
                end_time=start + timedelta(hours=row["duration_hours"]),
            )
            event.full_clean()
            event.save()
            EventStaff.objects.create(event=event, staff=staff)
            added += 1

        self.stdout.write(self.style.SUCCESS(f"3 accounts ready. Added {added} events."))
