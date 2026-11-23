from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from scheduling.models import (
    AvailabilitySlot,
    BookingRequest,
    CheckoutSession,
    MarketplaceResource,
)
from scheduling.services import start_checkout_session
from users.models import CustomUser

from .models import Event, EventDraft


class DeletePublishedDraftTests(TestCase):
    def setUp(self):
        self.organizer = CustomUser.objects.create_user(username="draft_delete_organizer", password="pw12345!")
        self.provider = CustomUser.objects.create_user(username="draft_delete_provider", password="pw12345!")
        self.other = CustomUser.objects.create_user(username="draft_delete_other", password="pw12345!")
        self.start = timezone.now() + timedelta(days=30)
        self.end = self.start + timedelta(hours=4)
        self.resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Draft Delete Vendor",
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )
        self.slot = AvailabilitySlot.objects.create(
            resource=self.resource,
            start_at=self.start,
            end_at=self.end,
            capacity_total=1,
        )
        self.event = Event.objects.create(
            user=self.organizer,
            organizer=self.organizer,
            name="Draft Delete Event",
            date=self.start.date(),
            status="published",
            is_draft=False,
        )
        self.draft = EventDraft.objects.create(
            organizer=self.organizer,
            status=EventDraft.Status.PUBLISHED,
            published_at=timezone.now(),
            data={"published_event_id": self.event.id},
        )
        self.client = APIClient()
        self.client.force_authenticate(self.organizer)

    def _accepted_request(self):
        return BookingRequest.objects.create(
            event=self.event,
            event_draft=self.draft,
            organizer=self.organizer,
            resource=self.resource,
            requested_start_at=self.start,
            requested_end_at=self.end,
            status=BookingRequest.Status.APPROVED,
            expires_at=timezone.now() + timedelta(hours=48),
        )

    def _delete(self, draft=None):
        return self.client.delete(f"/api/events/event-drafts/{(draft or self.draft).id}/")

    def test_an_accepted_request_survives_the_delete(self):
        accepted = self._accepted_request()

        response = self._delete()

        self.assertEqual(response.status_code, 409)
        self.assertIn("1 accepted", response.data["detail"])
        self.assertTrue(EventDraft.objects.filter(id=self.draft.id).exists())
        accepted.refresh_from_db()
        self.assertEqual(accepted.event_draft_id, self.draft.id)
        self.assertEqual(accepted.status, BookingRequest.Status.APPROVED)

    def test_a_live_hold_keeps_a_true_slot_count(self):
        accepted = self._accepted_request()
        session, _created = start_checkout_session(
            organizer=self.organizer,
            event_draft=self.draft,
            request_ids=[accepted.id],
        )
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.capacity_reserved, 1)

        response = self._delete()

        self.assertEqual(response.status_code, 409)
        self.slot.refresh_from_db()
        session.refresh_from_db()
        accepted.refresh_from_db()
        self.assertEqual(self.slot.capacity_reserved, 1)
        self.assertEqual(session.status, CheckoutSession.Status.ACTIVE)
        self.assertEqual(accepted.checkout_session_id, session.id)

    def test_a_published_draft_with_no_accepted_request_can_be_deleted(self):
        self.assertEqual(self._delete().status_code, 204)
        self.assertFalse(EventDraft.objects.filter(id=self.draft.id).exists())
        self.assertTrue(Event.objects.filter(id=self.event.id).exists())

    def test_an_unpublished_draft_can_still_be_deleted(self):
        draft = EventDraft.objects.create(organizer=self.organizer, data={})

        self.assertEqual(self._delete(draft).status_code, 204)
        self.assertFalse(EventDraft.objects.filter(id=draft.id).exists())

    def test_deleting_an_unpublished_draft_frees_its_held_slot(self):
        draft = EventDraft.objects.create(organizer=self.organizer, data={})
        held = BookingRequest.objects.create(
            event_draft=draft,
            organizer=self.organizer,
            resource=self.resource,
            requested_start_at=self.start,
            requested_end_at=self.end,
            status=BookingRequest.Status.APPROVED,
            expires_at=timezone.now() + timedelta(hours=48),
        )
        session, _created = start_checkout_session(
            organizer=self.organizer,
            event_draft=draft,
            request_ids=[held.id],
        )
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.capacity_reserved, 1)

        response = self._delete(draft)

        self.assertEqual(response.status_code, 204)
        self.slot.refresh_from_db()
        self.assertEqual(self.slot.capacity_reserved, 0)
        self.assertFalse(EventDraft.objects.filter(id=draft.id).exists())
        self.assertFalse(BookingRequest.objects.filter(id=held.id).exists())
        self.assertFalse(CheckoutSession.objects.filter(id=session.id).exists())

    def test_another_organizer_cannot_delete_the_draft(self):
        accepted = self._accepted_request()
        self.client.force_authenticate(self.other)

        response = self._delete()

        self.assertIn(response.status_code, {403, 404})
        self.assertTrue(BookingRequest.objects.filter(id=accepted.id).exists())
