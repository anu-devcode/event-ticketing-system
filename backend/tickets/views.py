from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone

from rest_framework.views import APIView
from rest_framework.response import Response

from accounts.models import User
from events.models import Event, EventStaff
from events.permissions import IsDoorStaff

from .models import Ticket
from .serializers import (
    TicketSerializer,
    PurchaseSerializer,
    CheckInSerializer,
)


class PurchaseTicketView(APIView):

    @transaction.atomic
    def post(self, request, pk):

        if request.user.role != User.Role.ATTENDEE:
            return Response(
                {"detail": "Only attendees can buy tickets."},
                status=403
            )

        serializer = PurchaseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        event = get_object_or_404(
            Event.objects.select_for_update(),
            pk=pk,
            status=Event.Status.PUBLISHED
        )

        if event.start_time <= timezone.now():
            return Response(
                {"detail": "Ticket sales have ended."},
                status=400
            )

        if event.tickets_sold >= event.capacity:
            return Response(
                {"detail": "Event is sold out."},
                status=409
            )

        if serializer.validated_data["payment_status"] == "failed":
            return Response(
                {"detail": "Payment failed."},
                status=400
            )

        ticket = Ticket.objects.create(
            event=event,
            attendee=request.user,
            price=event.ticket_price
        )

        event.tickets_sold += 1
        event.save(update_fields=["tickets_sold"])

        return Response(
            TicketSerializer(ticket).data,
            status=201
        )


class MyTicketsView(APIView):

    def get(self, request):

        if request.user.role != User.Role.ATTENDEE:
            return Response(
                {"detail": "Attendees only."},
                status=403
            )

        tickets = Ticket.objects.filter(
            attendee=request.user
        ).select_related("event").order_by("-purchased_at")

        return Response(
            TicketSerializer(tickets, many=True).data
        )


class CheckInView(APIView):

    permission_classes = [IsDoorStaff]

    @transaction.atomic
    def post(self, request, pk):

        serializer = CheckInSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        assigned = EventStaff.objects.filter(
            event_id=pk,
            event__status=Event.Status.PUBLISHED,
            staff=request.user
        ).exists()

        if not assigned:
            return Response(
                {"detail": "You are not assigned to this event."},
                status=403
            )

        ticket = Ticket.objects.select_for_update().filter(
            code=serializer.validated_data["code"]
        ).first()

        if not ticket:
            return Response(
                {"detail": "Invalid ticket."},
                status=404
            )

        if ticket.event_id != pk:
            return Response(
                {"detail": "Ticket belongs to another event."},
                status=400
            )

        if ticket.checked_in_at:
            return Response(
                {"detail": "Ticket already used."},
                status=409
            )

        ticket.checked_in_at = timezone.now()
        ticket.checked_in_by = request.user
        ticket.save(update_fields=["checked_in_at", "checked_in_by"])

        return Response({
            "detail": "Entry approved.",
            "checked_in_at": ticket.checked_in_at
        })


class MyCheckInsView(APIView):
    permission_classes = [IsDoorStaff]

    def get(self, request):
        assigned = EventStaff.objects.filter(staff=request.user).values("event_id")
        rows = Ticket.objects.filter(
            checked_in_by=request.user,
            checked_in_at__isnull=False,
            event_id__in=assigned,
        ).order_by("-checked_in_at", "-pk").values(
            "event_id", "event__title", "attendee__username", "checked_in_at"
        )
        response = Response([
            {
                "event_id": row["event_id"],
                "title": row["event__title"],
                "username": row["attendee__username"],
                "checked_in_at": row["checked_in_at"],
            } for row in rows
        ])
        response["Cache-Control"] = "private, no-store"
        return response
