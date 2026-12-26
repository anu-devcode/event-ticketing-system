from django.urls import path
from . import views


from django.urls import path as history_path
from .views import MyCheckInsView

urlpatterns = [
    history_path("my-check-ins/", MyCheckInsView.as_view(), name="my-check-ins"),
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