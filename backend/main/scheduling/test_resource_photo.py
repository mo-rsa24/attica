from django.test import TestCase
from rest_framework.test import APIClient

from artists.models import Artist
from users.models import CustomUser
from vendors.models import Category, Vendor

from .models import MarketplaceResource


class ResourcePhotoTests(TestCase):
    """A row shows a real photo or none, and a default picture never counts as a photo."""

    def setUp(self):
        self.user = CustomUser.objects.create_user(username="photo_artist", password="pw12345!")
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        self.artist = Artist.objects.create(name="Photo Artist", owner=self.user, user=self.user)
        MarketplaceResource.objects.create(
            owner=self.user,
            resource_type=MarketplaceResource.ResourceType.ARTIST,
            display_name="Photo Artist",
            timezone="UTC",
            artist=self.artist,
            is_active=True,
        )

    def _photo(self):
        response = self.client.get("/api/scheduling/resources/", {"resource_type": "artist"})
        self.assertEqual(response.status_code, 200)
        rows = response.data["results"] if isinstance(response.data, dict) else response.data
        return rows[0]["photo_url"]

    def _set(self, account=None, artist=None):
        CustomUser.objects.filter(id=self.user.id).update(profile_picture=account or "default_profile.jpg")
        Artist.objects.filter(id=self.artist.id).update(profile_image=artist or "")

    def test_a_real_account_picture_comes_first(self):
        self._set(account="profiles/real-face.jpg", artist="artist_profiles/stage.jpg")
        self.assertTrue(self._photo().endswith("/media/profiles/real-face.jpg"))

    def test_the_artist_image_is_used_when_the_account_picture_is_the_default(self):
        self._set(artist="artist_profiles/stage.jpg")
        self.assertTrue(self._photo().endswith("/media/artist_profiles/stage.jpg"))

    def test_the_default_picture_is_not_a_photo(self):
        self._set()
        self.assertIsNone(self._photo())

    def test_a_default_picture_on_the_artist_is_not_a_photo(self):
        self._set(artist="default_profile.jpg")
        self.assertIsNone(self._photo())

    def test_a_service_provider_uses_their_portfolio_picture(self):
        category = Category.objects.create(name="Catering")
        vendor = Vendor.objects.create(
            user=self.user, name="Photo Caterer", category=category, price_range="4200.00",
            description="Food.", portfolio="portfolio/plate.jpg",
        )
        self._set()
        MarketplaceResource.objects.all().update(
            artist=None, vendor=vendor, resource_type=MarketplaceResource.ResourceType.VENDOR,
        )
        response = self.client.get("/api/scheduling/resources/", {"resource_type": "vendor"})
        rows = response.data["results"] if isinstance(response.data, dict) else response.data
        self.assertTrue(rows[0]["photo_url"].endswith("/media/portfolio/plate.jpg"))

    def test_a_resource_with_no_artist_has_no_photo(self):
        MarketplaceResource.objects.all().update(artist=None)
        self.assertIsNone(self._photo())
