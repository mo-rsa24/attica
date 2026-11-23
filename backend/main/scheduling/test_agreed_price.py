from datetime import timedelta
from decimal import Decimal

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from artists.models import Artist
from events.models import EventDraft
from events.publishable import publishable_steps
from users.models import CustomUser

from .models import Booking, MarketplaceResource, ResourcePolicy


class AgreedPriceTests(TestCase):
    """A booking has no price column, so its price is read from the request that made it."""

    def setUp(self):
        self.client = APIClient()
        self.organizer = CustomUser.objects.create_user(username="price_organizer", password="pw12345!")
        self.provider = CustomUser.objects.create_user(username="price_artist", password="pw12345!")
        self.draft = EventDraft.objects.create(
            organizer=self.organizer,
            current_step="step3",
            data={"steps": publishable_steps(name="Price Event")},
        )
        self.artist = Artist.objects.create(
            name="Price Artist", owner=self.provider, user=self.provider, booking_fee=Decimal("8500.00"),
        )
        self.resource = self._resource(self.artist)
        self.start_at = (timezone.now() + timedelta(days=14)).replace(microsecond=0)
        self.end_at = self.start_at + timedelta(hours=2)

    def _resource(self, artist):
        resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.ARTIST,
            display_name=artist.name,
            timezone="UTC",
            artist=artist,
            is_active=True,
        )
        ResourcePolicy.objects.create(
            resource=resource,
            booking_mode=ResourcePolicy.BookingMode.APPROVAL_REQUIRED,
            min_notice_hours=0,
            max_horizon_days=365,
            requires_deposit=False,
            checkout_hold_minutes=30,
        )
        return resource

    def _requested(self, resource=None):
        self.client.force_authenticate(self.organizer)
        created = self.client.post(
            "/api/scheduling/requests/create/",
            {
                "event_draft_id": self.draft.id,
                "resource_id": (resource or self.resource).id,
                "start_at": self.start_at.isoformat(),
                "end_at": self.end_at.isoformat(),
                "attendee_count": 120,
            },
            format="json",
        )
        self.assertEqual(created.status_code, 201, created.data)
        return created.data["id"]

    def _publish_held(self, request_id):
        self.client.force_authenticate(self.organizer)
        held = self.client.post(
            "/api/scheduling/checkout-sessions/start/",
            {"event_draft_id": self.draft.id, "request_ids": [request_id]},
            format="json",
        )
        self.assertEqual(held.status_code, 201, held.data)
        published = self.client.post(f"/api/events/event-drafts/{self.draft.id}/publish/", format="json")
        self.assertEqual(published.status_code, 200, published.data)
        booking = Booking.objects.get(source_request_id=request_id)
        response = self.client.get(f"/api/scheduling/bookings/{booking.id}/")
        self.assertEqual(response.status_code, 200)
        return response.data

    def test_a_price_agreed_through_a_new_offer_is_on_the_booking(self):
        request_id = self._requested()
        self.client.force_authenticate(self.provider)
        countered = self.client.post(
            f"/api/scheduling/requests/{request_id}/counter/",
            {
                "counter_start_at": self.start_at.isoformat(),
                "counter_end_at": self.end_at.isoformat(),
                "counter_rate": "6500.00",
            },
            format="json",
        )
        self.assertEqual(countered.status_code, 200, countered.data)
        self.client.force_authenticate(self.organizer)
        accepted = self.client.post(f"/api/scheduling/requests/{request_id}/accept-counter/", {}, format="json")
        self.assertEqual(accepted.status_code, 200, accepted.data)

        booking = self._publish_held(request_id)

        self.assertEqual(Decimal(booking["agreed_price"]), Decimal("6500.00"))

    def test_accepting_at_the_listed_price_puts_it_on_the_booking(self):
        request_id = self._requested()
        self.client.force_authenticate(self.provider)
        self.assertEqual(
            self.client.post(f"/api/scheduling/requests/{request_id}/approve/", {}, format="json").status_code,
            200,
        )

        booking = self._publish_held(request_id)

        self.assertEqual(Decimal(booking["agreed_price"]), Decimal("8500.00"))

    def test_a_provider_with_no_listed_price_has_no_agreed_price(self):
        unpriced = self._resource(Artist.objects.create(name="Unpriced Artist", owner=self.provider, user=self.provider))
        request_id = self._requested(unpriced)
        self.client.force_authenticate(self.provider)
        self.client.post(f"/api/scheduling/requests/{request_id}/approve/", {}, format="json")

        booking = self._publish_held(request_id)

        self.assertIsNone(booking["agreed_price"])

    def test_a_resource_lists_its_price(self):
        self.client.force_authenticate(self.organizer)

        response = self.client.get("/api/scheduling/resources/", {"resource_type": "artist"})

        rows = response.data["results"] if isinstance(response.data, dict) else response.data
        self.assertEqual(Decimal(rows[0]["listed_price"]), Decimal("8500.00"))
