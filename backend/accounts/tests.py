from rest_framework.test import APITestCase, APIClient
from rest_framework import status

from .models import User


class AuthenticationTests(APITestCase):

    def setUp(self):
        self.register_url = "/api/auth/register/"
        self.login_url = "/api/auth/login/"
        self.logout_url = "/api/auth/logout/"
        self.me_url = "/api/auth/me/"

        self.user_data = {
            "username": "testcustomer",
            "email": "testcustomer@example.com",
            "password": "DemoTest!8472",
        }
        
    def test_attendee_registration(self):

        response = self.client.post(
            self.register_url,
            self.user_data,
            format="json"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED
        )

        user = User.objects.get(
            username="testcustomer"
        )

        self.assertEqual(user.role, User.Role.ATTENDEE)
        self.assertNotIn("password", response.data)
        self.assertTrue(
            user.check_password(self.user_data["password"])
        )

    def test_registration_cannot_assign_privileged_role(self):

        data = {
            **self.user_data,
            "role": "organizer",
            "is_superuser": True,
            "is_staff": True,
        }

        response = self.client.post(
            self.register_url,
            data,
            format="json"
        )

        self.assertEqual(response.status_code, 201)

        user = User.objects.get(
            username="testcustomer"
        )

        self.assertEqual(user.role, User.Role.ATTENDEE)
        self.assertFalse(user.is_superuser)
        self.assertFalse(user.is_staff)
    def test_anonymous_user_cannot_access_profile(self):

        response = self.client.get(self.me_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN
        )

    def test_login_and_logout(self):

        user = User.objects.create_user(
            **self.user_data
        )

        response = self.client.post(
            self.login_url,
            {
                "username": user.username,
                "password": self.user_data["password"],
            },
            format="json"
        )

        self.assertEqual(response.status_code, 200)

        response = self.client.get(self.me_url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["id"], user.id)

        response = self.client.post(self.logout_url)

        self.assertEqual(response.status_code, 200)

        response = self.client.get(self.me_url)

        self.assertEqual(response.status_code, 403)

    def test_login_requires_csrf_token(self):

        client = APIClient(enforce_csrf_checks=True)

        User.objects.create_user(**self.user_data)

        response = client.post(
            self.login_url,
            {
                "username": self.user_data["username"],
                "password": self.user_data["password"],
            },
            format="json"
        )

        self.assertEqual(response.status_code, 403)
        