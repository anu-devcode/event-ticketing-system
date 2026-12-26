from decimal import Decimal

from django.db import transaction
from django.db.models.deletion import ProtectedError
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Event, EventStaff


class EventEditSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = ("title", "location", "description", "start_time", "end_time",
                  "ticket_price", "capacity")

    def validate(self, data):
        event = self.instance
        start = data.get("start_time", event.start_time)
        end = data.get("end_time", event.end_time)
        errors = {}
        if start <= timezone.now():
            errors["start_time"] = "Choose a future start time."
        if end <= start:
            errors["end_time"] = "End time must be after the start."
        if data.get("ticket_price", event.ticket_price) < Decimal("0"):
            errors["ticket_price"] = "Price cannot be negative."
        minimum = max(1, event.tickets_sold, event.tickets.count())
        if data.get("capacity", event.capacity) < minimum:
            errors["capacity"] = f"Capacity must be at least {minimum}."
        if errors:
            raise serializers.ValidationError(errors)
        return data


class OrganizerAction(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk, action):
        if request.user.role != "organizer":
            return Response({"detail": "Organizers only."}, status=403)
        event = get_object_or_404(
            Event.objects.select_for_update(), pk=pk, organizer=request.user
        )
        if event.status not in ("draft", "published"):
            return Response({"detail": "This event is no longer editable."}, status=409)
        if action == "edit":
            if event.start_time <= timezone.now() and event.status == "published":
                return Response({"detail": "This event has already started."}, status=409)
            form = EventEditSerializer(event, data=request.data, partial=True)
            form.is_valid(raise_exception=True)
            form.save()
            return Response({"detail": "Changes saved."})

        if event.tickets_sold or event.tickets.exists():
            return Response({"detail": "Tickets have been sold. Keep the event published for check-in."}, status=409)
        if action == "unpublish":
            if event.status != "published":
                return Response({"detail": "This event is already a draft."}, status=409)
            event.status = "draft"
            event.save(update_fields=["status"])
            return Response({"detail": "Event moved to drafts."})
        if action == "delete":
            try:
                EventStaff.objects.filter(event=event).delete()
                event.delete()
            except ProtectedError:
                transaction.set_rollback(True)
                return Response({"detail": "Linked records prevent deletion."}, status=409)
            return Response({"detail": "Event deleted."})
        return Response({"detail": "Unknown action."}, status=404)
