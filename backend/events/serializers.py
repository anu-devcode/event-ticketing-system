from rest_framework import serializers
from django.utils import timezone

from .models import Event, EventStaff
from accounts.models import User


class EventSerializer(serializers.ModelSerializer):

    available_tickets = serializers.IntegerField(
        read_only=True
    )

    organizer_name = serializers.CharField(
        source="organizer.username",
        read_only=True
    )

    class Meta:
        model = Event

        fields = [
            "id",
            "organizer",
            "organizer_name",
            "title",
            "description",
            "location",
            "start_time",
            "end_time",
            "ticket_price",
            "capacity",
            "tickets_sold",
            "available_tickets",
            "status",
            "created_at",
            "updated_at",
            "checked_in_count",
        ]

        read_only_fields = [
            "id",
            "organizer",
            "tickets_sold",
            "status",
            "created_at",
            "updated_at",
        ]

    def validate_capacity(self, value):

        if value <= 0:
            raise serializers.ValidationError(
                "Capacity must be greater than zero."
            )

        if self.instance and value < self.instance.tickets_sold:
            raise serializers.ValidationError(
                "Capacity cannot be less than tickets already sold."
            )

        return value

    def validate_ticket_price(self, value):

        if value < 0:
            raise serializers.ValidationError(
                "Ticket price cannot be negative."
            )

        return value

    def validate(self, attrs):

        start_time = attrs.get(
            "start_time",
            getattr(self.instance, "start_time", None)
        )

        end_time = attrs.get(
            "end_time",
            getattr(self.instance, "end_time", None)
        )

        if "start_time" in attrs and start_time <= timezone.now():
            raise serializers.ValidationError({
                "start_time": "Event must start in the future."
            })

        if start_time and end_time and end_time <= start_time:
            raise serializers.ValidationError({
                "end_time": "End time must be after start time."
            })

        return attrs

    checked_in_count = serializers.SerializerMethodField()

    def get_checked_in_count(self, obj):
        return obj.tickets.filter(
            checked_in_at__isnull=False
        ).count()

class EventStaffSerializer(serializers.ModelSerializer):

    staff = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(
            role=User.Role.STAFF,
            is_active=True
        )
    )

    staff_name = serializers.CharField(
        source="staff.username",
        read_only=True
    )

    class Meta:
        model = EventStaff

        fields = [
            "id",
            "staff",
            "staff_name",
            "assigned_at",
        ]

        read_only_fields = [
            "id",
            "assigned_at",
        ]

class PublicEventSerializer(serializers.ModelSerializer):

    available_tickets = serializers.IntegerField(
        read_only=True
    )

    class Meta:
        model = Event

        fields = [
            "id",
            "title",
            "description",
            "location",
            "start_time",
            "end_time",
            "ticket_price",
            "available_tickets",
        ]

        read_only_fields = fields
