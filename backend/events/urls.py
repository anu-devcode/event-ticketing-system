from django.urls import path

from . import views


urlpatterns = [

    path(
        "",
        views.EventListCreateView.as_view(),
        name="event-list-create"
    ),

    path(
        "mine/",
        views.MyEventsView.as_view(),
        name="my-events"
    ),

    path(
        "<int:pk>/",
        views.EventDetailView.as_view(),
        name="event-detail"
    ),

    path(
        "<int:pk>/publish/",
        views.PublishEventView.as_view(),
        name="publish-event"
    ),
        path(
        "<int:pk>/staff/",
        views.EventStaffView.as_view(),
        name="event-staff"
    ),

    path(
        "assigned/",
        views.AssignedEventsView.as_view(),
        name="assigned-events"
    ),
]