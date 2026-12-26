from django.contrib.auth import get_user_model
from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from .models import EventStaff


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def staff_options(request):
    if request.user.role != "organizer":
        raise PermissionDenied()

    staff = get_user_model().objects.filter(
        role="staff", is_active=True
    ).order_by("username").values("id", "username", "first_name", "last_name")
    assignments = EventStaff.objects.filter(
        event__organizer=request.user, staff__role="staff", staff__is_active=True
    ).values_list("event_id", "staff_id")
    return Response({"staff": list(staff), "assignments": list(assignments)})
