from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from artists.models import Artist
from locations.models import Location
from vendors.models import Category, Vendor

from .models import MarketplaceResource


class ProviderLinkOwnershipTests(APITestCase):
    """A booking profile may only point at a venue, artist or vendor record its user owns."""

    url = "/api/scheduling/resources/"

    def setUp(self):
        users = get_user_model().objects
        self.mine = users.create_user(username="link-mine", email="mine@example.test")
        self.theirs = users.create_user(username="link-theirs", email="theirs@example.test")
        self.manager = users.create_user(username="link-manager", email="manager@example.test")
        self.staff = users.create_user(username="link-staff", email="staff@example.test", is_staff=True)
        category = Category.objects.create(name="Catering")
        self.records = {}
        for key, user in (("mine", self.mine), ("theirs", self.theirs)):
            self.records[key] = {
                "artist": Artist.objects.create(name=f"{key} act", owner=user, user=user),
                "vendor": Vendor.objects.create(
                    user=user, name=f"{key} food", category=category,
                    price_range="100.00", description="Test caterer",
                ),
                "venue": Location.objects.create(
                    name=f"{key} hall", owner=user, address="1 Test Street", capacity=50,
                ),
            }

    def create(self, kind, record, user=None):
        self.client.force_authenticate(user or self.mine)
        return self.client.post(
            self.url,
            {"resource_type": kind, "display_name": "Profile", kind: record.pk},
            format="json",
        )

    def test_cannot_create_a_profile_on_someone_elses_record(self):
        for kind in ("artist", "vendor", "venue"):
            with self.subTest(kind=kind):
                response = self.create(kind, self.records["theirs"][kind])
                self.assertEqual(response.status_code, 400, response.data)
                self.assertIn(kind, response.data)
        self.assertEqual(MarketplaceResource.objects.count(), 0)

    def test_cannot_move_an_existing_profile_onto_someone_elses_record(self):
        for kind in ("artist", "vendor", "venue"):
            with self.subTest(kind=kind):
                resource = MarketplaceResource.objects.create(
                    owner=self.mine, resource_type=kind, display_name=f"My {kind}",
                )
                self.client.force_authenticate(self.mine)
                response = self.client.patch(
                    f"{self.url}{resource.pk}/",
                    {kind: self.records["theirs"][kind].pk},
                    format="json",
                )
                self.assertEqual(response.status_code, 400, response.data)
                resource.refresh_from_db()
                self.assertIsNone(getattr(resource, f"{kind}_id"))

    def test_can_link_own_records(self):
        for kind in ("artist", "vendor", "venue"):
            with self.subTest(kind=kind):
                response = self.create(kind, self.records["mine"][kind])
                self.assertEqual(response.status_code, 201, response.data)

    def test_a_venue_agent_can_link_the_venue(self):
        venue = self.records["theirs"]["venue"]
        venue.agent = self.manager
        venue.save(update_fields=["agent"])
        response = self.create("venue", venue, user=self.manager)
        self.assertEqual(response.status_code, 201, response.data)

    def test_admin_can_link_any_record(self):
        response = self.create("artist", self.records["theirs"]["artist"], user=self.staff)
        self.assertEqual(response.status_code, 201, response.data)

    def test_an_existing_link_does_not_block_other_edits(self):
        theirs = self.records["theirs"]["artist"]
        resource = MarketplaceResource.objects.create(
            owner=self.mine, resource_type="artist", display_name="Old link", artist=theirs,
        )
        self.client.force_authenticate(self.mine)
        response = self.client.patch(
            f"{self.url}{resource.pk}/",
            {"display_name": "Renamed", "artist": theirs.pk},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
