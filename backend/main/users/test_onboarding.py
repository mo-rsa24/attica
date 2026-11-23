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
        self.assertFalse(UserProfile.objects.filter(user=user).exists())
