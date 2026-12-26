import uuid

from django.db import models
from django.conf import settings
from events.models import Event


class Ticket(models.Model):

    event = models.ForeignKey(
        Event,
        on_delete=models.PROTECT,
        related_name="tickets"
    )

    attendee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="tickets"
    )

    code = models.UUIDField(
        default=uuid.uuid4,
        unique=True,
        editable=False
    )

    price = models.DecimalField(
        max_digits=10,
        decimal_places=2
    )

    purchased_at = models.DateTimeField(
        auto_now_add=True
    )

    checked_in_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
        related_name="approved_tickets", null=True, blank=True, editable=False
    )

    checked_in_at = models.DateTimeField(
        null=True,
        blank=True
    )

    def __str__(self):
        return str(self.code)