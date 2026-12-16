from django.test import TestCase
from rest_framework.test import APIClient

from users.models import CustomUser, UserProfile
from vendors.models import VendorProfile


class NewAccountOnboardingTests(TestCase):
    update_url = "/api/accounts/profile/update/"

    def register(self, username="new_organizer"):
        client = APIClient()
        response = client.post(
            "/api/accounts/register/",
            {
                "username": username,
                "email": f"{username}@attica.test",
                "password": "NewOrganizerPass!23",
                "roles": ["EVENT_ORGANIZER"],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
        return client, CustomUser.objects.get(username=username)

    def test_a_new_account_gets_a_profile_row(self):
        _, user = self.register()

        self.assertEqual(UserProfile.objects.filter(user=user).count(), 1)

    def test_a_new_account_still_gets_a_vendor_profile(self):
        _, user = self.register()

        self.assertEqual(VendorProfile.objects.filter(user=user).count(), 1)

    def test_onboarding_saves_the_name(self):
        client, user = self.register()

        response = client.patch(
            self.update_url,
            {"first_name": "Naledi", "last_name": "Mokoena"},
            format="multipart",
        )

        self.assertEqual(response.status_code, 200)
        user.refresh_from_db()
        self.assertEqual((user.first_name, user.last_name), ("Naledi", "Mokoena"))
        self.assertEqual(response.data["roles"], ["EVENT_ORGANIZER"])

    def test_onboarding_with_no_name_still_continues(self):
        client, _ = self.register()

        response = client.patch(self.update_url, {}, format="multipart")

        self.assertEqual(response.status_code, 200)

    def test_saving_the_name_cannot_change_roles(self):
        client, user = self.register()

        response = client.patch(
            self.update_url,
            {"first_name": "Naledi", "roles": ["ADMIN"]},
            format="multipart",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(list(user.roles.values_list("name", flat=True)), ["EVENT_ORGANIZER"])

    def test_an_existing_account_with_no_profile_row_can_still_be_saved(self):
        _, user = self.register()
        UserProfile.objects.filter(user=user).delete()
        user = CustomUser.objects.get(pk=user.pk)

        user.first_name = "Naledi"
        user.save()

        user.refresh_from_db()
        self.assertEqual(user.first_name, "Naledi")
        self.assertEqual(UserProfile.objects.filter(user=user).count(), 1)


    def test_direct_user_creation_gets_exactly_one_profile(self):
        user = CustomUser.objects.create_user(username="direct")
        user.save()
        self.assertEqual(UserProfile.objects.filter(user=user).count(), 1)

    def test_missing_profile_can_be_read_or_updated(self):
        for method in ("get", "put"):
            with self.subTest(method=method):
                user = CustomUser.objects.bulk_create([CustomUser(username=method)])[0]
                client = APIClient()
                client.force_authenticate(user)
                response = (client.get("/api/accounts/profile/") if method == "get"
                            else client.put("/api/accounts/profile/", {"bio": "Hello"}, format="multipart"))
                self.assertEqual(response.status_code, 200)
                self.assertEqual(UserProfile.objects.filter(user=user).count(), 1)
                if method == "put":
                    self.assertEqual(user.profile.bio, "Hello")

    def test_missing_profile_does_not_block_login(self):
        from django.contrib.auth.hashers import make_password
        user = CustomUser.objects.bulk_create([
            CustomUser(username="legacy", password=make_password("LegacyPass!23"))
        ])[0]
        client = APIClient()
        self.assertTrue(client.login(username=user.username, password="LegacyPass!23"))
        self.assertEqual(UserProfile.objects.filter(user=user).count(), 1)
