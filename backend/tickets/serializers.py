from rest_framework import serializers
from .models import Ticket


class TicketSerializer(serializers.ModelSerializer):

    event_title = serializers.CharField(
        source="event.title"
    )

    location = serializers.CharField(
        source="event.location"
    )

    start_time = serializers.DateTimeField(
        source="event.start_time"
    )

    class Meta:
        model = Ticket

        fields = [
            "id",
            "event",
            "event_title",
            "location",
            "start_time",
            "code",
            "price",
            "purchased_at",
            "checked_in_at",
        ]


class PurchaseSerializer(serializers.Serializer):

    payment_status = serializers.ChoiceField(
        choices=["success", "failed"]
    )


class CheckInSerializer(serializers.Serializer):

    code = serializers.UUIDField()