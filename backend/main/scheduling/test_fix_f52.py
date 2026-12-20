from django.test import TestCase
from notifications.models import Notification
from . import test_accept_new_time as fixtures
from .models import AuditLog, BookingRequest
from users.models import CustomUser


class WrongUserTests(TestCase):
    setUp = fixtures.AcceptNewTimeTests.setUp
    _slot = fixtures.AcceptNewTimeTests._slot
    _countered = fixtures.AcceptNewTimeTests._countered

    def test_wrong_users_cannot_act(self):
        request_id = self._countered(event_draft_id=self.draft.id)
        stranger = CustomUser.objects.create_user(username='stranger')
        for actor, action in [(stranger, 'withdraw'), (self.provider, 'withdraw'), (stranger, 'nudge')]:
            with self.subTest(actor=actor.username, action=action):
                before = BookingRequest.objects.get(pk=request_id).status
                notifications = Notification.objects.count()
                audits = AuditLog.objects.count()
                self.client.force_authenticate(actor)
                response = self.client.post(f'/api/scheduling/requests/{request_id}/{action}/', {}, format='json')
                self.assertEqual(response.status_code, 403, response.data)
                self.assertEqual(BookingRequest.objects.get(pk=request_id).status, before)
                self.assertEqual(Notification.objects.count(), notifications)
                self.assertEqual(AuditLog.objects.count(), audits)
