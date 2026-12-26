from django.db import models
from django.conf import settings


class Event(models.Model):

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"

    organizer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="organized_events"
    )

    title = models.CharField(max_length=200)

    description = models.TextField()

    location = models.CharField(max_length=255)

    start_time = models.DateTimeField()

    end_time = models.DateTimeField()

    ticket_price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    capacity = models.PositiveIntegerField()

    tickets_sold = models.PositiveIntegerField(
        default=0
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    class Meta:

        ordering = ["start_time"]

        constraints = [

            models.CheckConstraint(
                condition=models.Q(capacity__gt=0),
                name="event_capacity_positive"
            ),

            models.CheckConstraint(
                condition=models.Q(ticket_price__gte=0),
                name="event_price_non_negative"
            ),

            models.CheckConstraint(
                condition=models.Q(
                    tickets_sold__lte=models.F("capacity")
                ),
                name="event_sales_within_capacity"
            ),

            models.CheckConstraint(
                condition=models.Q(
                    end_time__gt=models.F("start_time")
                ),
                name="event_end_after_start"
            ),
        ]

    @property
    def available_tickets(self):
        return self.capacity - self.tickets_sold

    def __str__(self):
        return self.title

class EventStaff(models.Model):

    event = models.ForeignKey(
        Event,
        on_delete=models.CASCADE,
        related_name="staff_assignments"
    )

    staff = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="event_assignments"
    )

    assigned_at = models.DateTimeField(
        auto_now_add=True
    )

    class Meta:

        constraints = [
            models.UniqueConstraint(
                fields=["event", "staff"],
                name="unique_event_staff_assignment"
            )
        ]

    def __str__(self):
        return f"{self.staff.username} - {self.event.title}"
        