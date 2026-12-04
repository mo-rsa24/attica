from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from events.models import Event

from .models import Artist, ArtistBooking


class ArtistPublicEventsTests(APITestCase):
    """An artist's public event list shows published events only."""

    def setUp(self):
        users = get_user_model().objects
        self.act = users.create_user(username="events-act", email="act@example.test")
        organizer = users.create_user(username="events-organizer", email="organizer@example.test")
        self.artist = Artist.objects.create(name="Test Act", owner=self.act, user=self.act)
        today = timezone.localdate()
        rows = (
            ("Published", "published", False),
            ("Draft", "draft", True),
            ("Half published", "published", True),
        )
        for name, status, is_draft in rows:
            event = Event.objects.create(
                user=organizer, name=name, date=today, status=status, is_draft=is_draft,
            )
            ArtistBooking.objects.create(artist=self.artist, event=event)

    def names(self, user=None):
        self.client.force_authenticate(user)
        response = self.client.get(f"/api/artists/artists/{self.artist.pk}/events/")
        self.assertEqual(response.status_code, 200)
        return [row["name"] for row in response.data]

    def test_a_visitor_sees_only_published_events(self):
        self.assertEqual(self.names(), ["Published"])

    def test_the_artist_sees_the_same_public_list(self):
        self.assertEqual(self.names(self.act), ["Published"])
