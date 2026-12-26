from rest_framework.permissions import BasePermission

from accounts.models import User
from .models import Event, EventStaff

class IsOrganizer(BasePermission):

    message = "Only organizers can perform this action."

    def has_permission(self, request, view):

        return (
            request.user.is_authenticated
            and request.user.role == User.Role.ORGANIZER
        )


class IsDoorStaff(BasePermission):

    message = "Only door staff can perform this action."

    def has_permission(self, request, view):

        return (
            request.user.is_authenticated
            and request.user.role == User.Role.STAFF
        )


class IsEventOwner(BasePermission):

    message = "You do not own this event."

    def has_object_permission(self, request, view, obj):

        if isinstance(obj, Event):
            return obj.organizer_id == request.user.id

        if isinstance(obj, EventStaff):
            return obj.event.organizer_id == request.user.id

        return False
        