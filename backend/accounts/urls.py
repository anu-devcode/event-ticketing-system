from django.urls import path

from . import views


urlpatterns = [
    path("register/", views.RegisterView.as_view(), name="register"),
    path("login/", views.LoginView.as_view(), name="login"),
    path("csrf-token/", views.csrf_token, name="csrf-token"),
    path("logout/", views.logout_user, name="logout"),
    path("me/", views.current_user, name="current-user"),
]