from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier

from django.db import connections
from django.utils import timezone
from rest_framework.test import APIClient, APITransactionTestCase

from accounts.models import User
from events.models import Event, EventStaff
from .models import Ticket


class TicketTests(APITransactionTestCase):

    def setUp(self):

        def create_user(name, role):
            return User.objects.create_user(
                username=name,
                email=f"{name}@example.com",
                password="TestPass!8274",
                role=role
            )

        self.organizer = create_user("organizer", "organizer")
        self.attendee = create_user("attendee", "attendee")
        self.other = create_user("other", "attendee")
        self.staff = create_user("staff", "staff")
        self.unassigned = create_user("unassigned", "staff")

        self.event = Event.objects.create(
            organizer=self.organizer,
            title="Test Event",
            description="Testing tickets",
            location="Addis Ababa",
            start_time=timezone.now() + timedelta(days=2),
            end_time=timezone.now() + timedelta(days=3),
            ticket_price=500,
            capacity=1,
            status="published"
        )

        EventStaff.objects.create(
            event=self.event,
            staff=self.staff
        )

        self.purchase_url = f"/api/tickets/purchase/{self.event.id}/"
        self.checkin_url = f"/api/tickets/check-in/{self.event.id}/"

    def purchase(self):
        self.client.force_authenticate(self.attendee)

        return self.client.post(
            self.purchase_url,
            {"payment_status": "success"},
            format="json"
        )

    def test_failed_payment(self):
        self.client.force_authenticate(self.attendee)

        response = self.client.post(
            self.purchase_url,
            {"payment_status": "failed"},
            format="json"
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(Ticket.objects.count(), 0)

        self.event.refresh_from_db()
        self.assertEqual(self.event.tickets_sold, 0)

    def test_no_overselling(self):
        self.assertEqual(self.purchase().status_code, 201)
        self.assertEqual(self.purchase().status_code, 409)
        self.assertEqual(Ticket.objects.count(), 1)

    def test_ticket_used_only_once(self):
        code = self.purchase().data["code"]

        self.client.force_authenticate(self.staff)

        first = self.client.post(
            self.checkin_url, {"code": code}, format="json"
        )

        second = self.client.post(
            self.checkin_url, {"code": code}, format="json"
        )

        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 409)

    def test_unassigned_staff_cannot_check_in(self):
        code = self.purchase().data["code"]

        self.client.force_authenticate(self.unassigned)

        response = self.client.post(
            self.checkin_url, {"code": code}, format="json"
        )

        self.assertEqual(response.status_code, 403)
        self.assertIsNone(Ticket.objects.get().checked_in_at)

    def test_attendee_cannot_see_other_tickets(self):
        self.purchase()

        self.client.force_authenticate(self.other)

        response = self.client.get("/api/tickets/mine/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])

    def test_concurrent_purchases(self):
        barrier = Barrier(2)

        def buy(user):
            try:
                client = APIClient()
                client.force_authenticate(user)

                barrier.wait(timeout=10)

                response = client.post(
                    self.purchase_url,
                    {"payment_status": "success"},
                    format="json"
                )

                return response.status_code

            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(
                executor.map(buy, [self.attendee, self.other])
            )

        self.assertEqual(sorted(results), [201, 409])
        self.assertEqual(Ticket.objects.count(), 1)

        self.event.refresh_from_db()
        self.assertEqual(self.event.tickets_sold, 1)