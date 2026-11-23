from django.test import TestCase
from rest_framework.test import APIClient

from locations.models import Location
from users.models import CustomUser
from vendors.models import Region

from .models import MarketplaceResource


class ResourceVenueDetailsTests(TestCase):
    def setUp(self):
        self.manager = CustomUser.objects.create_user(username="details_manager", password="pw12345!")
        self.client = APIClient()
        self.client.force_authenticate(self.manager)

    def _listed(self):
        response = self.client.get("/api/scheduling/resources/", {"resource_type": "venue"})
        self.assertEqual(response.status_code, 200)
        return response.data["results"] if isinstance(response.data, dict) else response.data

    def test_a_venue_lists_its_address_region_and_capacity(self):
        region = Region.objects.create(name="Gauteng")
        location = Location.objects.create(
            owner=self.manager, name="Details Hall", address="1 Hall Road, Sandton", capacity=450, region=region,
        )
        MarketplaceResource.objects.create(
            owner=self.manager,
            resource_type=MarketplaceResource.ResourceType.VENUE,
            display_name="Details Hall",
            timezone="UTC",
            venue=location,
            is_active=True,
        )

        self.assertEqual(
            self._listed()[0]["venue_details"],
            {"id": location.id, "address": "1 Hall Road, Sandton", "region": "Gauteng", "capacity": 450},
        )

    def test_a_resource_with_no_venue_has_no_details(self):
        MarketplaceResource.objects.create(
            owner=self.manager,
            resource_type=MarketplaceResource.ResourceType.VENUE,
            display_name="Unlinked",
            timezone="UTC",
            is_active=True,
        )

        self.assertIsNone(self._listed()[0]["venue_details"])
