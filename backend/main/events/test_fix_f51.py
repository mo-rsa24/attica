from django.test import TestCase
from notifications.models import Notification
from events.test_delete_published_draft import DeletePublishedDraftTests
from events.models import EventDraft
from scheduling.models import BookingRequest


class WithdrawOnDeleteTests(TestCase):
    setUp = DeletePublishedDraftTests.setUp
    _accepted_request = DeletePublishedDraftTests._accepted_request
    _delete = DeletePublishedDraftTests._delete

    def test_open_requests_notify_providers_before_cascade(self):
        requests = []
        for state, owner in [("pending", self.provider), ("counter_proposed", self.other)]:
            resource = type(self.resource).objects.create(
                owner=owner, resource_type="vendor", display_name=state,
            )
            booking = self._accepted_request()
            booking.status = state
            booking.resource = resource
            booking.save()
            requests.append((booking.pk, owner))
        self.assertEqual(self._delete().status_code, 204)
        for pk, owner in requests:
            notification = Notification.objects.filter(recipient=owner, data__request_id=pk).first()
            self.assertIsNotNone(notification)
            self.assertIn("withdrawn", notification.title)
            self.assertEqual(notification.message, f"{self.organizer.username} withdrew their booking request.")
            self.assertFalse(BookingRequest.objects.filter(pk=pk).exists())

    def test_unpublished_approved_request_still_cascades(self):
        self.draft.status = EventDraft.Status.DRAFT
        self.draft.save()
        booking = self._accepted_request()
        self.assertEqual(self._delete().status_code, 204)
        self.assertFalse(BookingRequest.objects.filter(pk=booking.pk).exists())

    def test_empty_draft_deletes(self):
        self.assertEqual(self._delete().status_code, 204)
        self.assertFalse(EventDraft.objects.filter(pk=self.draft.pk).exists())
