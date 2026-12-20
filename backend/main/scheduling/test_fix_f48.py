from django.test import TestCase
from . import test_accept_new_time as fixtures
from .models import Booking, BookingRequest
from events.models import Event


class BookedRequestTests(TestCase):
    setUp = fixtures.AcceptNewTimeTests.setUp
    _slot = fixtures.AcceptNewTimeTests._slot

    def test_full_provider_refused(self):
        event = Event.objects.create(user=self.organizer, organizer=self.organizer, name='Booked', date=self.asked_start.date())
        Booking.objects.create(event=event, organizer=self.organizer, resource=self.resource,
                               start_at=self.asked_start, end_at=self.asked_end, attendee_count=1,
                               status=Booking.Status.CONFIRMED)
        self.asked_slot.capacity_reserved = 1
        self.asked_slot.save()
        self.client.force_authenticate(self.organizer)
        before = BookingRequest.objects.count()
        response = self.client.post('/api/scheduling/requests/create/', {
            'event_draft_id': self.draft.id, 'resource_id': self.resource.id,
            'start_at': self.asked_start.isoformat(), 'end_at': self.asked_end.isoformat(),
            'attendee_count': 1}, format='json')
        self.assertEqual(response.status_code, 409, response.data)
        self.assertIn('This provider is already booked for that time.', str(response.data))
        self.assertEqual(BookingRequest.objects.count(), before)

    def test_adjacent_and_pending_and_capacity(self):
        self.client.force_authenticate(self.organizer)
        payload = {'event_draft_id': self.draft.id, 'resource_id': self.resource.id,
                   'start_at': self.asked_start.isoformat(), 'end_at': self.asked_end.isoformat(), 'attendee_count': 1}
        self.assertEqual(self.client.post('/api/scheduling/requests/create/', payload, format='json').status_code, 201)
        self.assertEqual(self.client.post('/api/scheduling/requests/create/', payload, format='json').status_code, 201)
        self.asked_slot.capacity_total = 2
        self.asked_slot.save()
        event = Event.objects.create(user=self.organizer, organizer=self.organizer,
                                     name='Capacity', date=self.asked_start.date())
        booking = dict(event=event, organizer=self.organizer, resource=self.resource,
                       start_at=self.asked_start, end_at=self.asked_end, attendee_count=1,
                       status=Booking.Status.CONFIRMED)
        Booking.objects.create(**booking)
        self.assertEqual(self.client.post('/api/scheduling/requests/create/', payload, format='json').status_code, 201)
        Booking.objects.create(**booking)
        self.assertEqual(self.client.post('/api/scheduling/requests/create/', payload, format='json').status_code, 409)
        payload.update(start_at=self.asked_end.isoformat(), end_at=self.new_end.isoformat())
        self.assertEqual(self.client.post('/api/scheduling/requests/create/', payload, format='json').status_code, 201)

    def test_confirmed_booking_without_slots_is_refused(self):
        from .models import AvailabilitySlot
        AvailabilitySlot.objects.filter(resource=self.resource).update(is_bookable=False)
        self.test_full_provider_refused()

    def test_another_organizers_pending_request_does_not_block(self):
        from users.models import CustomUser
        other = CustomUser.objects.create_user(username='other')
        BookingRequest.objects.create(organizer=other, resource=self.resource,
            event_draft=self.draft, requested_start_at=self.asked_start,
            requested_end_at=self.asked_end, attendee_count=1, status=BookingRequest.Status.PENDING)
        self.client.force_authenticate(self.organizer)
        response = self.client.post('/api/scheduling/requests/create/', {
            'event_draft_id': self.draft.id, 'resource_id': self.resource.id,
            'start_at': self.asked_start.isoformat(), 'end_at': self.asked_end.isoformat(),
            'attendee_count': 1}, format='json')
        self.assertEqual(response.status_code, 201, response.data)

    def test_another_organizers_hold_does_not_block(self):
        from datetime import timedelta
        from django.utils import timezone
        from users.models import CustomUser
        other = CustomUser.objects.create_user(username='holding_organizer')
        BookingRequest.objects.create(organizer=other, resource=self.resource,
            event_draft=self.draft, requested_start_at=self.asked_start,
            requested_end_at=self.asked_end, attendee_count=1,
            status=BookingRequest.Status.APPROVED,
            draft_hold_expires_at=timezone.now() + timedelta(minutes=30))
        self.asked_slot.capacity_reserved = 1
        self.asked_slot.save()
        self.client.force_authenticate(self.organizer)
        response = self.client.post('/api/scheduling/requests/create/', {
            'event_draft_id': self.draft.id, 'resource_id': self.resource.id,
            'start_at': self.asked_start.isoformat(), 'end_at': self.asked_end.isoformat(),
            'attendee_count': 1}, format='json')
        self.assertEqual(response.status_code, 201, response.data)
