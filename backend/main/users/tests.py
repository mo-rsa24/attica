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


class RegisterRolesTests(TestCase):
    PUBLIC_ROLES = [choice for choice, _label in Role.Names.choices]

    def setUp(self):
        self.client = APIClient()

    def register(self, username, roles):
        return self.client.post(
            "/api/accounts/register/",
            {
                "username": username,
                "email": f"{username}@example.com",
                "password": "StrongPass!234",
                "roles": roles,
            },
            format="json",
        )

    def assert_refused(self, username, roles):
        roles_before = set(Role.objects.values_list("name", flat=True))

        response = self.register(username, roles)

        self.assertEqual(response.status_code, 400)
        self.assertIn("roles", response.data)
        self.assertFalse(get_user_model().objects.filter(username=username).exists())
        self.assertEqual(set(Role.objects.values_list("name", flat=True)), roles_before)

    def test_admin_role_is_refused(self):
        self.assert_refused("wants_admin", ["ADMIN"])

    def test_every_name_outside_the_five_public_roles_is_refused(self):
        for index, name in enumerate(["admin", "ORGANIZER", "VENDOR", "VENUE", "SUPERUSER", ""]):
            with self.subTest(name=name):
                self.assert_refused(f"wrong_role_{index}", [name])

    def test_a_public_role_cannot_carry_admin_with_it(self):
        self.assert_refused("mixed_roles", ["ARTIST", "ADMIN"])

    def test_each_public_role_can_sign_up(self):
        for index, role in enumerate(self.PUBLIC_ROLES):
            with self.subTest(role=role):
                response = self.register(f"public_role_{index}", [role])
                self.assertEqual(response.status_code, 201)
                self.assertEqual(response.data["user"]["roles"], [role])

    def test_several_public_roles_can_sign_up_together(self):
        response = self.register("many_hats", ["EVENT_ORGANIZER", "ARTIST", "TICKET_BUYER"])

        self.assertEqual(response.status_code, 201)
        self.assertCountEqual(response.data["user"]["roles"], ["EVENT_ORGANIZER", "ARTIST", "TICKET_BUYER"])

    def test_sign_up_without_a_role_still_works(self):
        response = self.client.post(
            "/api/accounts/register/",
            {"username": "no_role", "email": "no_role@example.com", "password": "StrongPass!234"},
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["user"]["roles"], [])
