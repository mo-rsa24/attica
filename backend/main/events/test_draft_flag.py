from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .models import Event


class DraftFlagFollowsPublishTests(TestCase):
    def setUp(self):
        self.organizer = get_user_model().objects.create_user(username="flag_organizer", password="pw12345!")
        self.client = APIClient()
        self.client.force_authenticate(self.organizer)
        self.day = timezone.localdate() + timedelta(days=30)

    def _event(self, status, is_draft):
        return Event.objects.create(
            user=self.organizer,
            organizer=self.organizer,
            name="Flag Event",
            region="Gauteng",
            date=self.day,
            status=status,
            is_draft=is_draft,
        )

    def _patch(self, event, data):
        return self.client.patch(f"/api/events/events/{event.id}/", data, format="json")

    def test_a_published_event_cannot_be_flagged_as_a_draft(self):
        event = self._event("published", False)

        response = self._patch(event, {"is_draft": True})

        self.assertEqual(response.status_code, 200)
        event.refresh_from_db()
        self.assertEqual((event.status, event.is_draft), ("published", False))

    def test_a_draft_cannot_be_flagged_as_live_without_publishing(self):
        event = self._event("draft", True)

        response = self._patch(event, {"is_draft": False})

        self.assertEqual(response.status_code, 200)
        event.refresh_from_db()
        self.assertEqual((event.status, event.is_draft), ("draft", True))

    def test_a_new_event_cannot_start_flagged_as_live(self):
        response = self.client.post(
            "/api/events/events/",
            {"name": "New Flag Event", "date": self.day.isoformat(), "organizer": self.organizer.id, "is_draft": False},
            format="json",
        )

        self.assertEqual(response.status_code, 201, response.data)
        event = Event.objects.get(id=response.data["id"])
        self.assertEqual((event.status, event.is_draft), ("draft", True))

    def test_publishing_still_clears_the_flag(self):
        event = self._event("draft", True)
        from datetime import time, timedelta
        event.guest_count, event.notes, event.venue = 50, "A complete event.", "1 Test Road"
        event.end_date, event.end_time = event.date + timedelta(days=1), time(23)
        event.save()

        response = self.client.post(f"/api/events/events/{event.id}/publish/", {}, format="json")

        self.assertEqual(response.status_code, 200)
        event.refresh_from_db()
        self.assertEqual((event.status, event.is_draft), ("published", False))

    def test_other_fields_on_a_published_event_can_still_change(self):
        event = self._event("published", False)

        response = self._patch(event, {"name": "Renamed", "is_draft": True})

        self.assertEqual(response.status_code, 200)
        event.refresh_from_db()
        self.assertEqual(event.name, "Renamed")
        self.assertFalse(event.is_draft)
