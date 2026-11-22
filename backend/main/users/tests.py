from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from users.models import Role


class SeedE2EFiveRolesTests(TestCase):
    PASSWORD = "E2eOrganizerPass!23"
    EXPECTED_ROLES = {
        "e2e-organizer": Role.Names.EVENT_ORGANIZER,
        "e2e-artist": Role.Names.ARTIST,
        "e2e-service": Role.Names.SERVICE_PROVIDER,
        "e2e-venue": Role.Names.VENUE_MANAGER,
        "e2e-buyer": Role.Names.TICKET_BUYER,
    }

    def seed(self):
        call_command("seed_e2e", stdout=StringIO())

    def test_each_role_has_one_working_login(self):
        self.seed()
        client = APIClient()
        for username, role in self.EXPECTED_ROLES.items():
            with self.subTest(username=username):
                response = client.post(
                    "/api/accounts/login/",
                    {"username": username, "password": self.PASSWORD},
                    format="json",
                )
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.data["user"]["roles"], [role])

    def test_reseeding_keeps_added_roles_and_creates_no_duplicates(self):
        self.seed()
        artist = get_user_model().objects.get(username="e2e-artist")
        extra_role = Role.objects.get(name=Role.Names.EVENT_ORGANIZER)
        artist.roles.add(extra_role)

        self.seed()

        self.assertTrue(artist.has_role(Role.Names.ARTIST))
        self.assertTrue(artist.has_role(Role.Names.EVENT_ORGANIZER))
        self.assertEqual(
            get_user_model().objects.filter(username__in=self.EXPECTED_ROLES).count(),
            5,
        )
        self.assertEqual(Role.objects.filter(name__in=self.EXPECTED_ROLES.values()).count(), 5)
