from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from locations.models import Location

from .models import Event, EventDraft
from .publishable import publishable_steps

ADDRESS = "1 Mandela Square, Sandton, Johannesburg, Gauteng, South Africa"


class PublishKeepsAddressTests(TestCase):
    def setUp(self):
        self.organizer = get_user_model().objects.create_user(username="address_organizer", password="pw12345!")
        self.client = APIClient()
        self.client.force_authenticate(self.organizer)
        self.start = (timezone.now() + timedelta(days=30)).isoformat()

    def _publish(self, step4, draft=None):
        draft = draft or EventDraft.objects.create(organizer=self.organizer, data={})
        draft.data = {
            **(draft.data or {}),
            "steps": {
                **publishable_steps(with_address=False, name="Address Event", start_date=self.start),
                "step4": step4,
            },
        }
        draft.save(update_fields=["data"])
        response = self.client.post(f"/api/events/event-drafts/{draft.id}/publish/", {}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        return draft, Event.objects.get(id=response.data["published_event_id"])

    def test_the_step_4_address_is_on_the_published_event(self):
        _draft, event = self._publish({"location": {"lat": -26.1076, "lon": 28.0567, "address": ADDRESS}})

        self.assertEqual(event.venue, ADDRESS)

    def test_the_event_api_returns_the_address(self):
        _draft, event = self._publish({"location": {"lat": -26.1076, "lon": 28.0567, "address": ADDRESS}})

        response = self.client.get(f"/api/events/events/{event.id}/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["venue"], ADDRESS)

    def test_a_changed_address_reaches_the_event_on_republish(self):
        draft, event = self._publish({"location": {"lat": -26.1, "lon": 28.0, "address": "Old Road, Sandton"}})

        draft.refresh_from_db()
        _draft, republished = self._publish({"location": {"lat": -26.2, "lon": 28.1, "address": ADDRESS}}, draft)

        self.assertEqual(republished.id, event.id)
        self.assertEqual(republished.venue, ADDRESS)

    def test_a_long_address_is_cut_to_the_column_length(self):
        long_address = "A" * 300

        _draft, event = self._publish({"location": {"lat": -26.1, "lon": 28.0, "address": long_address}})

        self.assertEqual(event.venue, "A" * 255)

    def test_a_named_location_keeps_its_name(self):
        _draft, event = self._publish({"location": {"name": "The Dome", "address": ADDRESS}})

        self.assertEqual(event.venue, "The Dome")

    def test_a_chosen_venue_stays_linked(self):
        venue = Location.objects.create(owner=self.organizer, name="Linked Hall", address="2 Hall Road", capacity=100)

        _draft, event = self._publish({"location_id": venue.id})

        self.assertEqual(event.location_id, venue.id)

    def test_no_address_is_refused_on_a_first_publish(self):
        draft = EventDraft.objects.create(
            organizer=self.organizer,
            data={"steps": publishable_steps(with_address=False, start_date=self.start)},
        )

        response = self.client.post(f"/api/events/event-drafts/{draft.id}/publish/", {}, format="json")

        self.assertEqual(response.status_code, 400)
        self.assertIn("address", response.data)
        self.assertFalse(Event.objects.filter(organizer=self.organizer).exists())
