from django.contrib.auth import login, logout
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import (
    UserSerializer,
    RegisterSerializer,
    LoginSerializer,
)


@api_view(["GET"])
def current_user(request):
    serializer = UserSerializer(request.user)

    return Response(serializer.data)

@api_view(["GET"])
@permission_classes([AllowAny])
def csrf_token(request):

    return Response({
        "csrfToken": get_token(request)
    })
@method_decorator(csrf_protect, name="dispatch")
class RegisterView(APIView):

    permission_classes = [AllowAny]

    def post(self, request):

        serializer = RegisterSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        user = serializer.save()

        return Response(
            UserSerializer(user).data,
            status=status.HTTP_201_CREATED
        )

@method_decorator(csrf_protect, name="dispatch")
class LoginView(APIView):

    permission_classes = [AllowAny]

    def post(self, request):

        serializer = LoginSerializer(
            data=request.data,
            context={"request": request}
        )

        serializer.is_valid(raise_exception=True)

        user = serializer.validated_data["user"]

        login(request, user)

        return Response({
            "message": "Login successful.",
            "user": UserSerializer(user).data,
            "csrfToken": get_token(request)
        })
        
@api_view(["POST"])
def logout_user(request):

    logout(request)

    return Response({
        "message": "Logout successful."
    })