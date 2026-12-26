from django.shortcuts import get_object_or_404
from django.db import transaction
from django.utils import timezone

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, SAFE_METHODS
from rest_framework import status

from .models import Event
from .serializers import EventSerializer, PublicEventSerializer
from .permissions import IsOrganizer, IsEventOwner

from .models import Event, EventStaff

from .serializers import (
    EventSerializer,
    PublicEventSerializer,
    EventStaffSerializer,
)

from .permissions import (
    IsOrganizer,
    IsEventOwner,
    IsDoorStaff,
)

class EventListCreateView(APIView):

    def get_permissions(self):

        if self.request.method in SAFE_METHODS:
            return [AllowAny()]

        return [IsOrganizer()]

    def get(self, request):

        events = Event.objects.filter(
            status=Event.Status.PUBLISHED,
            start_time__gt=timezone.now()
        )

        serializer = PublicEventSerializer(
            events,
            many=True
        )

        return Response(serializer.data)

    def post(self, request):

        serializer = EventSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        event = serializer.save(
            organizer=request.user
        )

        return Response(
            EventSerializer(event).data,
            status=status.HTTP_201_CREATED
        )
class MyEventsView(APIView):

    permission_classes = [IsOrganizer]

    def get(self, request):

        events = Event.objects.filter(
            organizer=request.user
        ).select_related("organizer")

        serializer = EventSerializer(
            events,
            many=True
        )

        return Response(serializer.data)

class EventDetailView(APIView):

    def get_permissions(self):

        if self.request.method in SAFE_METHODS:
            return [AllowAny()]

        return [IsOrganizer(), IsEventOwner()]

    def get(self, request, pk):

        event = get_object_or_404(
            Event,
            pk=pk,
            status=Event.Status.PUBLISHED
        )

        serializer = PublicEventSerializer(event)

        return Response(serializer.data)

    @transaction.atomic
    def patch(self, request, pk):

        event = get_object_or_404(
            Event.objects.select_for_update(),
            pk=pk
        )

        self.check_object_permissions(request, event)

        serializer = EventSerializer(
            event,
            data=request.data,
            partial=True
        )

        serializer.is_valid(raise_exception=True)

        serializer.save()

        return Response(serializer.data)

class PublishEventView(APIView):

    permission_classes = [
        IsOrganizer,
        IsEventOwner
    ]

    @transaction.atomic
    def post(self, request, pk):

        event = get_object_or_404(
            Event.objects.select_for_update(),
            pk=pk
        )

        self.check_object_permissions(request, event)

        if event.status == Event.Status.PUBLISHED:
            return Response(
                {"detail": "Event is already published."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if event.start_time <= timezone.now():
            return Response(
                {"detail": "Cannot publish a past event."},
                status=status.HTTP_400_BAD_REQUEST
            )

        event.status = Event.Status.PUBLISHED

        event.save(
            update_fields=["status", "updated_at"]
        )

        return Response(EventSerializer(event).data)

class EventStaffView(APIView):

    permission_classes = [
        IsOrganizer,
        IsEventOwner
    ]

    def get_event(self, request, pk):

        event = get_object_or_404(Event, pk=pk)

        self.check_object_permissions(request, event)

        return event

    def get(self, request, pk):

        event = self.get_event(request, pk)

        assignments = EventStaff.objects.filter(
            event=event
        ).select_related("staff")

        serializer = EventStaffSerializer(
            assignments,
            many=True
        )

        return Response(serializer.data)

    def post(self, request, pk):

        event = self.get_event(request, pk)

        serializer = EventStaffSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        staff = serializer.validated_data["staff"]

        assignment, created = EventStaff.objects.get_or_create(
            event=event,
            staff=staff
        )

        if not created:
            return Response(
                {"detail": "Staff already assigned to this event."},
                status=status.HTTP_400_BAD_REQUEST
            )

        return Response(
            EventStaffSerializer(assignment).data,
            status=status.HTTP_201_CREATED
        )

class AssignedEventsView(APIView):

    permission_classes = [IsDoorStaff]

    def get(self, request):

        events = Event.objects.filter(
            staff_assignments__staff=request.user,
            status=Event.Status.PUBLISHED
        )

        serializer = PublicEventSerializer(
            events,
            many=True
        )

        return Response(serializer.data)
        
