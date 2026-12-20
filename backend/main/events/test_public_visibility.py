from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .models import Event, EventDraft


class PublicEventVisibilityTests(TestCase):
    def setUp(self):
        self.owner = get_user_model().objects.create_user(username="visibility_owner")
        self.other = get_user_model().objects.create_user(username="visibility_other")
        self.client = APIClient()
        self.day = timezone.localdate() + timedelta(days=10)
        self.live = self.event("published", False)
        self.hidden = [self.event("draft", True), self.event("draft", False),
                       self.event("published", True)]
        # A timestamp alone must never grant publication.
        Event.objects.filter(pk__in=[e.pk for e in self.hidden]).update(published_at=timezone.now())
        self.draft = EventDraft.objects.create(organizer=self.owner, current_step="step1", data={})
        self.foreign_draft = EventDraft.objects.create(organizer=self.other, current_step="step1", data={})

    def event(self, status, is_draft, **kwargs):
        return Event.objects.create(user=self.owner, organizer=self.owner, name="Synthetic event", region="Gauteng",
                                    date=self.day, start_date=timezone.now() + timedelta(days=10),
                                    status=status, is_draft=is_draft, guest_count=10, **kwargs)

    def ids(self, response):
        self.assertEqual(response.status_code, 200, response.data)
        data = response.data
        return {row["id"] for row in (data["results"] if isinstance(data, dict) else data)}

    def test_public_reads_require_both_flags_for_every_viewer(self):
        for viewer in (None, self.owner, self.other):
            self.client.force_authenticate(viewer)
            for path in ("/api/events/events/", "/api/events/events/?lat=invalid&lng=invalid",
                         "/api/events/events/upcoming/",
                         "/api/events/upcoming/", "/api/events/events/popular/",
                         "/events/", "/events/upcoming/", "/events/popular/"):
                with self.subTest(viewer=viewer, path=path):
                    self.assertEqual(self.ids(self.client.get(path)), {self.live.pk})
            for prefix in ("/api/events/events/", "/events/"):
                self.assertEqual(self.client.get(f"{prefix}{self.live.pk}/").status_code, 200)
                for event in self.hidden:
                    self.assertEqual(self.client.get(f"{prefix}{event.pk}/").status_code, 404)

    def test_similar_is_public_only_with_and_without_personalization(self):
        for viewer in (None, self.owner, self.other):
            self.client.force_authenticate(viewer)
            self.assertEqual(self.ids(self.client.get("/api/events/similar/")), {self.live.pk})

    def test_limits_apply_after_visibility_filter(self):
        for _ in range(12):
            event = self.event("draft", True)
            Event.objects.filter(pk=event.pk).update(date=self.day - timedelta(days=1), guest_count=1000)
        visible = {self.live.pk}
        for _ in range(11):
            visible.add(self.event("published", False).pk)
        for path, limit in (("/api/events/events/upcoming/", 8), ("/api/events/events/popular/", 10)):
            ids = self.ids(self.client.get(path))
            self.assertEqual(len(ids), limit)
            self.assertTrue(ids <= visible)

    def test_owner_my_events_and_draft_access_remain_private(self):
        self.assertIn(self.client.get("/api/events/my-events/").status_code, (401, 403))
        self.client.force_authenticate(self.owner)
        response = self.client.get("/api/events/my-events/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual({row["id"] for row in response.data["drafts"]}, {self.draft.pk})
        self.assertEqual({row["id"] for row in response.data["published"]},
                         {self.live.pk, self.hidden[2].pk})
        self.assertEqual(self.client.get(f"/api/events/event-drafts/{self.draft.pk}/").status_code, 200)
        self.assertEqual(self.client.get(f"/api/events/event-drafts/{self.foreign_draft.pk}/").status_code, 404)
        self.client.force_authenticate(self.other)
        response = self.client.get("/api/events/my-events/")
        self.assertEqual(response.data["published"], [])
        self.assertEqual({row["id"] for row in response.data["drafts"]}, {self.foreign_draft.pk})

    def test_owner_can_edit_and_publish_but_other_user_cannot(self):
        event = self.hidden[0]
        from datetime import time, timedelta
        event.guest_count, event.notes, event.venue = 50, "A complete event.", "1 Test Road"
        event.end_date, event.end_time = event.date + timedelta(days=1), time(23)
        event.save()
        path = f"/api/events/events/{event.pk}/"
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.patch(path, {"name": "Changed"}).status_code, 404)
        self.assertEqual(self.client.post(path + "publish/").status_code, 404)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.patch(path, {"name": "Changed"}).status_code, 200)
        self.assertEqual(self.client.post(path + "publish/").status_code, 200)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(path).status_code, 200)
