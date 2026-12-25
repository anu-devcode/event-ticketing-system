from django.urls import path
from . import views


urlpatterns = [
    path(
        "purchase/<int:pk>/",
        views.PurchaseTicketView.as_view(),
        name="purchase-ticket"
    ),

    path(
        "mine/",
        views.MyTicketsView.as_view(),
        name="my-tickets"
    ),

    path(
        "check-in/<int:pk>/",
        views.CheckInView.as_view(),
        name="check-in"
    ),
]