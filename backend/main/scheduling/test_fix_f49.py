from django.test import TestCase
from . import test_accept_new_time as fixtures


class CounterEventTimeTests(TestCase):
    setUp = fixtures.AcceptNewTimeTests.setUp
    _slot = fixtures.AcceptNewTimeTests._slot
    _countered = fixtures.AcceptNewTimeTests._countered

    def test_keep_draft_time(self):
        request_id = self._countered(event_draft_id=self.draft.id)
        original = self.draft.data
        response = self.client.post(f'/api/scheduling/requests/{request_id}/accept-counter/', {}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertTrue(response.data['event_time_differs'])
        self.assertEqual(response.data['agreed_window']['start'], self.new_start.isoformat())
        self.draft.refresh_from_db()
        self.assertEqual(self.draft.data, original)

    def test_move_draft_time(self):
        request_id = self._countered(event_draft_id=self.draft.id)
        response = self.client.post(f'/api/scheduling/requests/{request_id}/accept-counter/', {'move_event_time': True}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertFalse(response.data['event_time_differs'])
        self.assertEqual(response.data['event_window'], response.data['agreed_window'])

    def test_published_windows(self):
        from django.conf import settings
        from zoneinfo import ZoneInfo
        from events.models import Event
        for move, equal in [(False, False), (True, False), (False, True)]:
            with self.subTest(move=move, equal=equal):
                start = self.new_start if equal else self.asked_start
                end = self.new_end if equal else self.asked_end
                zone = ZoneInfo(settings.EVENT_TIME_ZONE)
                event = Event.objects.create(user=self.organizer, organizer=self.organizer, name='Live',
                    date=start.astimezone(zone).date(), start_date=start, start_time=start,
                    end_date=end.astimezone(zone).date(), end_time=end.astimezone(zone).time(), status='published')
                # Each scenario has its own available window.
                request_id = self._countered(event_id=event.id)
                response = self.client.post(f'/api/scheduling/requests/{request_id}/accept-counter/', {'move_event_time': move}, format='json')
                self.assertEqual(response.status_code, 200, response.data)
                self.assertEqual(response.data['event_time_differs'], not (move or equal))
                event.refresh_from_db()
                self.assertEqual(event.start_date, self.new_start if move else start)
                from .models import Booking
                Booking.objects.filter(source_request_id=request_id).update(status=Booking.Status.CANCELLED)
                self.new_slot.capacity_reserved = 0
                self.new_slot.save()

    def test_equal_draft_window(self):
        from django.conf import settings
        from zoneinfo import ZoneInfo
        zone = ZoneInfo(settings.EVENT_TIME_ZONE)
        start, end = self.new_start.astimezone(zone), self.new_end.astimezone(zone)
        self.draft.data['steps']['step1'].update(start_date=start.isoformat(),
            end_date=end.date().isoformat(), end_time=end.time().isoformat())
        self.draft.save()
        request_id = self._countered(event_draft_id=self.draft.id)
        response = self.client.post(f'/api/scheduling/requests/{request_id}/accept-counter/', {}, format='json')
        self.assertEqual(response.status_code, 200, response.data)
        self.assertFalse(response.data['event_time_differs'])
