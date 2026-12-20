from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import Event, EventDraft
from events.publishable import publishable_steps
from users.models import CustomUser


class PublishValidationTests(TestCase):
    def setUp(self):
        self.organizer = CustomUser.objects.create_user(username="publish_organizer", password="pw12345!")
        self.client = APIClient()
        self.client.force_authenticate(self.organizer)

    def _draft(self, step1, step5=None):
        steps = publishable_steps(name="Validation Event", **step1)
        if step5 is not None:
            steps["step5"] = step5
        return EventDraft.objects.create(organizer=self.organizer, current_step="step1", data={"steps": steps})

    def _publish(self, draft):
        return self.client.post(f"/api/events/event-drafts/{draft.id}/publish/", format="json")

    def _assert_refused(self, draft, field):
        before = Event.objects.count()
        response = self._publish(draft)
        self.assertEqual(response.status_code, 400)
        self.assertIn(field, response.data)
        draft.refresh_from_db()
        self.assertEqual(draft.status, EventDraft.Status.DRAFT)
        self.assertEqual(Event.objects.count(), before)

    def test_past_start_datetime_is_refused(self):
        yesterday = (timezone.now() - timedelta(days=1)).isoformat()
        self._assert_refused(self._draft({"start_date": yesterday}), "start_date")

    def test_past_wizard_format_start_is_refused(self):
        local_past = timezone.localtime() - timedelta(days=1)
        self._assert_refused(self._draft({"start_date": local_past.strftime("%Y-%m-%dT%H:%M")}), "start_date")

    def test_past_date_without_a_time_is_refused(self):
        yesterday = str(timezone.localdate() - timedelta(days=1))
        self._assert_refused(self._draft({"date": yesterday}), "start_date")

    def test_future_start_publishes(self):
        future = (timezone.now() + timedelta(days=7)).isoformat()
        self.assertEqual(self._publish(self._draft({"start_date": future})).status_code, 200)

    def test_today_without_a_time_publishes(self):
        self.assertEqual(self._publish(self._draft({"date": str(timezone.localdate())})).status_code, 200)

    def test_republishing_an_unchanged_start_after_it_passes_is_allowed(self):
        future = timezone.now() + timedelta(days=7)
        draft = self._draft({"start_date": future.isoformat()})
        first = self._publish(draft)
        self.assertEqual(first.status_code, 200)
        past = timezone.now() - timedelta(days=1)
        Event.objects.filter(id=first.data["published_event_id"]).update(start_date=past, date=past.date())
        draft.refresh_from_db()
        draft.data["steps"]["step1"]["start_date"] = past.isoformat()
        draft.save(update_fields=["data"])

        self.assertEqual(self._publish(draft).status_code, 200)

    def test_republishing_with_a_start_moved_into_the_past_is_refused(self):
        future = timezone.now() + timedelta(days=7)
        draft = self._draft({"start_date": future.isoformat()})
        first = self._publish(draft)
        self.assertEqual(first.status_code, 200)
        draft.refresh_from_db()
        draft.data["steps"]["step1"]["start_date"] = (timezone.now() - timedelta(days=1)).isoformat()
        draft.save(update_fields=["data"])

        response = self._publish(draft)

        self.assertEqual(response.status_code, 400)
        event = Event.objects.get(id=first.data["published_event_id"])
        self.assertGreater(event.start_date, timezone.now())

    def test_negative_draft_price_is_refused(self):
        future = (timezone.now() + timedelta(days=7)).isoformat()
        draft = self._draft({"start_date": future}, {"base_price": "-10.00"})
        self._assert_refused(draft, "base_price")

    def test_free_draft_publishes(self):
        future = (timezone.now() + timedelta(days=7)).isoformat()
        draft = self._draft({"start_date": future}, {"base_price": "0.00"})
        self.assertEqual(self._publish(draft).status_code, 200)

    def test_negative_price_on_direct_create_is_refused(self):
        response = self.client.post(
            "/api/events/events/",
            {"name": "Bad Price", "base_price": "-10.00", "currency": "ZAR", "date": "2030-01-01"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("base_price", response.data)

    def test_free_event_on_direct_create_is_allowed(self):
        response = self.client.post(
            "/api/events/events/",
            {"name": "Free Event", "base_price": "0.00", "currency": "ZAR", "date": "2030-01-01"},
            format="json",
        )

        self.assertEqual(response.status_code, 201)

    def _direct_event(self, *, day, status="draft", base_price="0.00"):
        return Event.objects.create(
            user=self.organizer,
            organizer=self.organizer,
            name="Direct Event",
            region="Gauteng",
            date=day,
            status=status,
            is_draft=status == "draft",
            base_price=base_price,
        )

    def test_direct_publish_refuses_a_past_event(self):
        event = self._direct_event(day=timezone.localdate() - timedelta(days=1))

        response = self.client.post(f"/api/events/events/{event.id}/publish/", format="json")

        self.assertEqual(response.status_code, 400)
        event.refresh_from_db()
        self.assertEqual(event.status, "draft")

    def test_direct_publish_allows_a_future_event(self):
        from datetime import time, timedelta
        event = self._direct_event(day=timezone.localdate() + timedelta(days=7))
        event.guest_count, event.notes, event.venue = 50, "A complete event.", "1 Test Road"
        event.end_date, event.end_time = event.date + timedelta(days=1), time(23)
        event.save()

        response = self.client.post(f"/api/events/events/{event.id}/publish/", format="json")

        self.assertEqual(response.status_code, 200)
