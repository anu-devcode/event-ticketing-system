from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from accounts.models import User
from events.models import Event, EventStaff


class Command(BaseCommand):

    help = "Create local demonstration data"

    @transaction.atomic
    def handle(self, *args, **kwargs):

        if not settings.DEBUG:
            raise CommandError("Demo data requires DEBUG=True.")

        def create_user(username, role):

            user, created = User.objects.get_or_create(
                username=username,
                defaults={
                    "email": f"{username}@example.com",
                    "role": role,
                }
            )

            if created:
                user.set_password("TiketDemo!2026")
                user.save()

            return user

        organizer = create_user("demo_organizer", "organizer")
        create_user("demo_attendee", "attendee")
        staff = create_user("demo_staff", "staff")

        events = [
            ("Addis Tech Summit", "Skylight Hotel", 500, 100),
            ("Jazz Evening", "Addis Ababa", 350, 60),
            ("Startup Meetup", "Bole", 200, 50),
            ("Digital Innovation Expo", "Addis Ababa", 750, 150),
        ]

        for index, (title, location, price, capacity) in enumerate(events):

            start = timezone.now() + timedelta(days=7 + index * 3)

            event, created = Event.objects.get_or_create(
                organizer=organizer,
                title=title,
                defaults={
                    "description": f"Join us for {title}.",
                    "location": location,
                    "ticket_price": price,
                    "capacity": capacity,
                    "start_time": start,
                    "end_time": start + timedelta(hours=4),
                    "status": Event.Status.PUBLISHED,
                }
            )

            EventStaff.objects.get_or_create(
                event=event,
                staff=staff
            )

        self.stdout.write(
            self.style.SUCCESS("Demo data created successfully.")
        )