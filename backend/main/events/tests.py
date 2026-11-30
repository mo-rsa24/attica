import tempfile
from datetime import date, datetime, timezone as datetime_timezone

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase
from .models import EventDraft, Event, EventDraftAsset
from .publishable import publishable_steps


User = get_user_model()


class EventDraftAPITests(APITestCase):
    def setUp(self):
        self.temp_media = tempfile.TemporaryDirectory()
        self.media_override = override_settings(MEDIA_ROOT=self.temp_media.name)
        self.media_override.enable()
        self.addCleanup(self.media_override.disable)
        self.addCleanup(self.temp_media.cleanup)
        self.organizer = User.objects.create_user(username="organizer", password="password")
        self.other_user = User.objects.create_user(username="intruder", password="password")

    def test_create_event_draft_sets_defaults(self):
        self.client.force_authenticate(user=self.organizer)
        response = self.client.post("/api/events/event-drafts/", {"data": {"name": "My Event"}}, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        draft = EventDraft.objects.get(pk=response.data["id"])
        self.assertEqual(draft.organizer, self.organizer)
        self.assertEqual(draft.status, EventDraft.Status.DRAFT)
        self.assertEqual(draft.current_step, "step1")
        self.assertEqual(draft.data["name"], "My Event")

    def test_mine_filter_returns_only_owned_drafts(self):
        EventDraft.objects.create(organizer=self.organizer, current_step="details")
        EventDraft.objects.create(organizer=self.other_user, current_step="details")

        self.client.force_authenticate(user=self.organizer)
        response = self.client.get("/api/events/event-drafts/?mine=true")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["organizer_id"], self.organizer.id)

    def test_partial_update_merges_data_and_updates_step(self):
        draft = EventDraft.objects.create(organizer=self.organizer, current_step="details", data={"a": 1})
        self.client.force_authenticate(user=self.organizer)

        response = self.client.patch(
            f"/api/events/event-drafts/{draft.id}/",
            {"data": {"b": 2}, "current_step": "tickets"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        draft.refresh_from_db()
        self.assertEqual(draft.data, {"a": 1, "b": 2})
        self.assertEqual(draft.current_step, "tickets")

    def test_publish_sets_status_and_timestamp(self):
        draft = EventDraft.objects.create(organizer=self.organizer, current_step="details", data={"steps": publishable_steps()})
        self.client.force_authenticate(user=self.organizer)

        response = self.client.post(f"/api/events/event-drafts/{draft.id}/publish/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        draft.refresh_from_db()
        self.assertEqual(draft.status, EventDraft.Status.PUBLISHED)
        self.assertIsNotNone(draft.published_at)
        self.assertLessEqual(draft.published_at, timezone.now())

    def test_upload_asset_persists_on_draft(self):
        draft = EventDraft.objects.create(organizer=self.organizer, current_step="step8")
        self.client.force_authenticate(user=self.organizer)

        response = self.client.post(
            f"/api/events/event-drafts/{draft.id}/assets/",
            {
                "file": SimpleUploadedFile("poster.png", b"poster-bytes", content_type="image/png"),
                "asset_type": EventDraftAsset.AssetType.MEDIA,
                "current_step": "step8",
            },
            format="multipart",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        draft.refresh_from_db()
        self.assertEqual(draft.current_step, "step8")
        self.assertEqual(draft.assets.count(), 1)
        asset = draft.assets.get()
        self.assertEqual(asset.asset_type, EventDraftAsset.AssetType.MEDIA)
        self.assertEqual(asset.mime_type, "image/png")
        self.assertEqual(response.data["assets"][0]["name"], "poster.png")

    def test_uploading_seating_chart_replaces_previous_file(self):
        draft = EventDraft.objects.create(organizer=self.organizer, current_step="step5")
        self.client.force_authenticate(user=self.organizer)

        first = self.client.post(
            f"/api/events/event-drafts/{draft.id}/assets/",
            {
                "file": SimpleUploadedFile("chart-a.pdf", b"%PDF-first", content_type="application/pdf"),
                "asset_type": EventDraftAsset.AssetType.SEATING_CHART,
                "current_step": "step5",
            },
            format="multipart",
        )
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)

        second = self.client.post(
            f"/api/events/event-drafts/{draft.id}/assets/",
            {
                "file": SimpleUploadedFile("chart-b.pdf", b"%PDF-second", content_type="application/pdf"),
                "asset_type": EventDraftAsset.AssetType.SEATING_CHART,
                "current_step": "step5",
            },
            format="multipart",
        )
        self.assertEqual(second.status_code, status.HTTP_201_CREATED)

        draft.refresh_from_db()
        self.assertEqual(draft.assets.filter(asset_type=EventDraftAsset.AssetType.SEATING_CHART).count(), 1)
        self.assertEqual(draft.assets.get(asset_type=EventDraftAsset.AssetType.SEATING_CHART).name, "chart-b.pdf")

    def test_delete_asset_removes_the_asset_record(self):
        draft = EventDraft.objects.create(organizer=self.organizer, current_step="step8")
        asset = EventDraftAsset.objects.create(
            draft=draft,
            asset_type=EventDraftAsset.AssetType.MEDIA,
            name="poster.png",
            file=SimpleUploadedFile("poster.png", b"poster-bytes", content_type="image/png"),
            mime_type="image/png",
            size=12,
        )
        self.client.force_authenticate(user=self.organizer)

        response = self.client.delete(f"/api/events/event-drafts/{draft.id}/assets/{asset.id}/")

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(draft.assets.filter(id=asset.id).exists())

    def test_publish_maps_uploaded_assets_to_the_event(self):
        draft = EventDraft.objects.create(
            organizer=self.organizer,
            current_step="step8",
            data={
                "steps": {
                    **publishable_steps(
                        name="Launch Party",
                        date=str(timezone.now().date()),
                        guest_count=120,
                        category="Music",
                    ),
                    "step5": {
                        "base_price": "250.00",
                        "currency": "ZAR",
                        "refund_policy": "full",
                        "max_tickets_per_buyer": 6,
                        "is_seated": True,
                        "is_age_restricted": True,
                        "access_type": "private",
                    },
                }
            },
        )
        poster = EventDraftAsset.objects.create(
            draft=draft,
            asset_type=EventDraftAsset.AssetType.MEDIA,
            name="poster.png",
            file=SimpleUploadedFile("poster.png", b"poster-bytes", content_type="image/png"),
            mime_type="image/png",
            size=12,
        )
        EventDraftAsset.objects.create(
            draft=draft,
            asset_type=EventDraftAsset.AssetType.SEATING_CHART,
            name="chart.pdf",
            file=SimpleUploadedFile("chart.pdf", b"%PDF-chart", content_type="application/pdf"),
            mime_type="application/pdf",
            size=10,
        )
        self.client.force_authenticate(user=self.organizer)

        response = self.client.post(f"/api/events/event-drafts/{draft.id}/publish/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        published_event = Event.objects.get(id=response.data["published_event_id"])
        self.assertEqual(published_event.name, "Launch Party")
        self.assertEqual(published_event.status, "published")
        self.assertTrue(published_event.image_url.startswith("http://testserver/media/"))
        self.assertEqual(published_event.banner_image, published_event.image_url)
        self.assertEqual(published_event.seating_chart.name, draft.assets.get(asset_type=EventDraftAsset.AssetType.SEATING_CHART).file.name)
        self.assertEqual(str(published_event.base_price), "250.00")
        self.assertEqual(published_event.max_tickets_per_buyer, 6)
        self.assertTrue(published_event.is_seated)
        self.assertTrue(published_event.is_age_restricted)
        self.assertEqual(published_event.access_type, "private")
        self.assertIn(poster.file.name.split("/")[-1], published_event.image_url)

    def test_republish_updates_existing_event(self):
        existing_event = Event.objects.create(
            user=self.organizer,
            organizer=self.organizer,
            name="Original Name",
            date=timezone.now().date(),
            status="published",
            is_draft=False,
            image_url="https://example.com/original.png",
        )
        draft = EventDraft.objects.create(
            organizer=self.organizer,
            current_step="step8",
            status=EventDraft.Status.PUBLISHED,
            published_at=timezone.now(),
            data={
                "published_event_id": existing_event.id,
                "steps": {
                    "step1": {
                        "name": "Updated Name",
                        "date": str(timezone.now().date()),
                    },
                    "step5": {
                        "is_seated": False,
                    },
                },
            },
        )
        EventDraftAsset.objects.create(
            draft=draft,
            asset_type=EventDraftAsset.AssetType.MEDIA,
            name="fresh-poster.png",
            file=SimpleUploadedFile("fresh-poster.png", b"fresh-poster", content_type="image/png"),
            mime_type="image/png",
            size=12,
        )
        self.client.force_authenticate(user=self.organizer)

        response = self.client.post(f"/api/events/event-drafts/{draft.id}/publish/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        existing_event.refresh_from_db()
        self.assertEqual(existing_event.name, "Updated Name")
        self.assertTrue(existing_event.image_url.startswith("http://testserver/media/"))

    def test_cross_organizer_access_denied(self):
        draft = EventDraft.objects.create(organizer=self.organizer, current_step="details")
        self.client.force_authenticate(user=self.other_user)

        # 404 matches a draft that does not exist, so the API never confirms another organizer's draft.
        response = self.client.get(f"/api/events/event-drafts/{draft.id}/")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

        response = self.client.patch(f"/api/events/event-drafts/{draft.id}/", {"current_step": "tickets"})
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

        response = self.client.post(f"/api/events/event-drafts/{draft.id}/publish/")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

        response = self.client.delete(f"/api/events/event-drafts/{draft.id}/")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

        draft.refresh_from_db()
        self.assertEqual(draft.current_step, "details")
        self.assertEqual(draft.status, EventDraft.Status.DRAFT)

class MyEventsAPITests(APITestCase):
    def setUp(self):
        self.organizer = User.objects.create_user(username="organizer", password="password")
        self.other_user = User.objects.create_user(username="intruder", password="password")
        self.published_event = Event.objects.create(
            user=self.organizer,
            organizer=self.organizer,
            name="Organizer Event",
            date=date(2030, 6, 20),
            start_date=datetime(2030, 6, 19, 22, 30, tzinfo=datetime_timezone.utc),
            start_time=datetime(2030, 6, 19, 21, 30, tzinfo=datetime_timezone.utc),
            status="published",
            is_draft=False,
        )
        self.other_event = Event.objects.create(
            user=self.other_user,
            organizer=self.other_user,
            name="Not Mine",
            date=timezone.now().date(),
            status="published",
            is_draft=False,
        )
        self.draft = EventDraft.objects.create(
            organizer=self.organizer,
            current_step="step3",
            data={"name": "Draft Event"},
        )
        self.foreign_draft = EventDraft.objects.create(
            organizer=self.other_user,
            current_step="step1",
            data={"name": "Other Draft"},
        )

    def test_authentication_required(self):
        response = self.client.get("/api/events/my-events/")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_returns_only_my_events(self):
        self.client.force_authenticate(user=self.organizer)
        response = self.client.get("/api/events/my-events/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("drafts", response.data)
        self.assertIn("published", response.data)

        draft_ids = {item["id"] for item in response.data["drafts"]}
        event_ids = {item["id"] for item in response.data["published"]}

        self.assertIn(self.draft.id, draft_ids)
        self.assertNotIn(self.foreign_draft.id, draft_ids)

        self.assertIn(self.published_event.id, event_ids)
        self.assertNotIn(self.other_event.id, event_ids)

        first_published = response.data["published"][0]
        self.assertEqual(first_published["record_type"], "event")
        self.assertEqual(first_published["lifecycle_state"], "published")
        self.assertEqual(first_published["status"], "published")
        self.assertFalse(first_published["is_draft"])
        self.assertEqual(first_published["scheduled_date"], "2030-06-20")
        self.assertEqual(first_published["scheduled_start_at"], "2030-06-19T22:30:00+00:00")
        self.assertIsNone(first_published["published_event_id"])

        draft = response.data["drafts"][0]
        self.assertEqual(draft["name"], "Draft Event")
        self.assertEqual(draft["record_type"], "draft")
        self.assertEqual(draft["status"], "draft")
        self.assertEqual(draft["current_step"], "step3")
        self.assertIsNone(draft["scheduled_date"])
        self.assertIsNone(draft["scheduled_start_at"])
        self.assertIsNone(draft["published_event_id"])

    @override_settings(TIME_ZONE="Africa/Johannesburg")
    def test_draft_calendar_dates_and_start_timestamps_are_independent(self):
        cases = (
            (
                {"steps": {"step1": {"date": "2030-06-20"}}, "date": "2030-06-21"},
                "2030-06-20",
                None,
            ),
            (
                {"step1": {"date": "2030-06-20", "start_date": "2030-06-20T00:30+0200"}},
                "2030-06-20",
                "2030-06-20T00:30:00+02:00",
            ),
            (
                {"steps": {"step1": {"start_date": "2030-06-20T00:30"}}},
                None,
                "2030-06-20T00:30:00+02:00",
            ),
            (
                {"steps": {"step1": None}, "start_date": "2030-06-19T22:30:00Z"},
                None,
                "2030-06-19T22:30:00+00:00",
            ),
            ({"date": "2030-06-20", "start_date": "2030-06-20"}, "2030-06-20", None),
            ({"date": "2030-02-30", "start_date": "2030-02-30T00:30Z"}, None, None),
            ({"start_date": "2030-06-20T00:30+04:99"}, None, None),
            ({"steps": [], "eventDetails": None, "date": {}, "start_date": True}, None, None),
            (["malformed legacy payload"], None, None),
        )
        expected = {}
        for payload, calendar_day, start_at in cases:
            draft = EventDraft.objects.create(organizer=self.organizer, current_step="step1", data=payload)
            expected[draft.id] = (calendar_day, start_at)

        self.client.force_authenticate(user=self.organizer)
        response = self.client.get("/api/events/my-events/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        rows = {row["id"]: row for row in response.json()["drafts"]}
        for draft_id, schedule in expected.items():
            with self.subTest(draft_id=draft_id):
                self.assertEqual(
                    (rows[draft_id]["scheduled_date"], rows[draft_id]["scheduled_start_at"]),
                    schedule,
                )

    def test_event_without_start_date_does_not_use_start_time(self):
        self.published_event.start_date = None
        self.published_event.save(update_fields=["start_date"])
        self.client.force_authenticate(user=self.organizer)

        response = self.client.get("/api/events/my-events/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        row = response.json()["published"][0]
        self.assertEqual(row["scheduled_date"], "2030-06-20")
        self.assertIsNone(row["scheduled_start_at"])

    def test_retained_draft_exposes_persisted_publication_reference(self):
        self.draft.data = {"steps": {"step1": {"name": "Retained Draft"}}, "published_event_id": self.published_event.id}
        self.draft.status = EventDraft.Status.PUBLISHED
        self.draft.save(update_fields=["data", "status"])
        self.client.force_authenticate(user=self.organizer)

        response = self.client.get("/api/events/my-events/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        row = response.json()["drafts"][0]
        self.assertEqual(row["id"], self.draft.id)
        self.assertEqual(row["name"], "Retained Draft")
        self.assertEqual(row["published_event_id"], self.published_event.id)
        self.assertEqual(row["status"], "published")
        self.assertEqual(row["lifecycle_state"], "draft")
        self.assertEqual(row["readiness_state"], "ready")
        self.assertTrue(row["is_draft"])
        self.assertEqual(response.json()["published"][0]["id"], self.published_event.id)

        update = self.client.patch(
            "/api/events/my-events/", {"published_event_id": self.other_event.id}, format="json"
        )
        self.assertEqual(update.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
        self.draft.refresh_from_db()
        self.assertEqual(self.draft.data["published_event_id"], self.published_event.id)
        self.assertEqual(self.draft.status, EventDraft.Status.PUBLISHED)

    def test_invalid_publication_references_are_null(self):
        unpublished = Event.objects.create(
            user=self.organizer, organizer=self.organizer, name="Unpublished", date=date(2030, 6, 20)
        )
        invalid_ids = (
            None, True, 0, -1, str(self.published_event.id), float(self.published_event.id),
            [self.published_event.id], {"id": self.published_event.id}, 2**100,
            unpublished.id + 1, self.other_event.id, unpublished.id,
        )
        for invalid_id in invalid_ids:
            EventDraft.objects.create(
                organizer=self.organizer,
                current_step="step3",
                status=EventDraft.Status.PUBLISHED,
                data={"published_event_id": invalid_id},
            )
        self.draft.data = {"published_event_id": self.published_event.id}
        self.draft.save(update_fields=["data"])

        self.client.force_authenticate(user=self.organizer)
        response = self.client.get("/api/events/my-events/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        rows = response.json()["drafts"]
        self.assertEqual(len(rows), len(invalid_ids) + 1)
        for row in rows:
            with self.subTest(draft_id=row["id"]):
                self.assertIsNone(row["published_event_id"])
