from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import Location


class VenueOwnerChecksTests(APITestCase):
    """Only a venue's owner, its listed agent or staff may change or delete it."""

    def setUp(self):
        users = get_user_model().objects
        self.owner = users.create_user(username="venue-owner", email="owner@example.test")
        self.agent = users.create_user(username="venue-agent", email="agent@example.test")
        self.other = users.create_user(username="venue-other", email="other@example.test")
        self.staff = users.create_user(username="venue-staff", email="staff@example.test", is_staff=True)
        self.venue = Location.objects.create(
            name="Test Hall", owner=self.owner, agent=self.agent,
            address="1 Test Street", capacity=50,
        )
        self.url = f"/api/locations/venues/{self.venue.pk}/"

    def rename(self, user, method="patch"):
        self.client.force_authenticate(user)
        data = {"name": "Renamed"}
        if method == "put":
            data.update(address="1 Test Street", capacity=50)
        return getattr(self.client, method)(self.url, data, format="multipart")

    def assertName(self, name):
        self.venue.refresh_from_db()
        self.assertEqual(self.venue.name, name)

    def test_another_user_cannot_change_the_venue(self):
        for method in ("patch", "put"):
            with self.subTest(method=method):
                self.assertEqual(self.rename(self.other, method).status_code, 403)
                self.assertName("Test Hall")

    def test_another_user_cannot_delete_the_venue(self):
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.delete(self.url).status_code, 403)
        self.assertTrue(Location.objects.filter(pk=self.venue.pk).exists())

    def test_a_signed_out_visitor_cannot_change_the_venue(self):
        self.assertEqual(self.rename(None).status_code, 401)
        self.assertName("Test Hall")

    def test_owner_agent_and_staff_can_still_change_it(self):
        for user in (self.owner, self.agent, self.staff):
            with self.subTest(user=user.username):
                response = self.rename(user)
                self.assertEqual(response.status_code, 200, response.data)
        self.assertName("Renamed")

    def test_another_user_can_still_read_it(self):
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(self.url).status_code, 200)

    def test_owner_can_delete_it(self):
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.delete(self.url).status_code, 204)
