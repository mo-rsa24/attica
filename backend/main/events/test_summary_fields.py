"""Synthetic My Work summary contract and bounded ticket aggregation."""
from datetime import date, datetime, time
from types import SimpleNamespace

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIRequestFactory, force_authenticate

from .models import Event, EventDraft
from .serializer import MyEventSummarySerializer, EventDetailSerializer
from .views import MyEventsAPIView
from tickets.models import Ticket


class SummaryFieldsTests(TestCase):
    def setUp(self):
        self.owner = get_user_model().objects.create_user(username='summary-owner')
        self.other = get_user_model().objects.create_user(username='summary-other')

    def event(self, **kwargs):
        return Event.objects.create(**dict(user=self.owner, organizer=self.owner,
            name='Synthetic', date=date(2030, 6, 20), status='published') | kwargs)

    def listing(self):
        request = APIRequestFactory().get('/api/events/my-events/')
        force_authenticate(request, self.owner)
        response = MyEventsAPIView.as_view()(request)
        self.assertEqual(response.status_code, 200)
        return response.data

    def test_counts_match_detail_and_keep_legacy_membership_without_n_plus_one(self):
        event = self.event(is_draft=True)
        Ticket.objects.create(event=event, buyer=self.other, quantity=3)
        Ticket.objects.create(event=event, buyer=self.owner, quantity=2, payment_status='paid')
        hidden = self.event(status='draft', is_draft=False)
        Ticket.objects.create(event=hidden, buyer=self.owner, quantity=9)
        self.event(user=self.other, organizer=self.other)
        fallback = self.event(organizer=None)
        with self.assertNumQueries(2):
            data = self.listing()
        self.assertEqual(set(data), {'drafts', 'published'})
        rows = {row['id']: row for row in data['published']}
        self.assertEqual(set(rows), {event.pk, fallback.pk})
        detail = EventDetailSerializer(event, context={'request': SimpleNamespace(user=self.owner)})
        self.assertEqual(rows[event.pk]['reserved_ticket_count'], detail.data['reserved_ticket_count'])
        self.assertEqual(rows[event.pk]['reserved_ticket_count'], 5)
        self.assertEqual(rows[fallback.pk]['reserved_ticket_count'], 0)
        self.assertIsNone(MyEventSummarySerializer(hidden).data['reserved_ticket_count'])
        for _ in range(10):
            extra = self.event()
            Ticket.objects.create(event=extra, buyer=self.other, quantity=4)
        with self.assertNumQueries(2):
            self.listing()

    @override_settings(TIME_ZONE='Africa/Johannesburg')
    def test_draft_saved_values_and_offsets(self):
        cases = [
            ({'steps': {'step1': {'guest_count': '42', 'end_date': '2030-06-21T00:30'}}}, 42, '2030-06-21T00:30:00+02:00'),
            ({'step1': {'capacity': '7', 'end_date': '2030-06-20T22:30Z'}}, 7, '2030-06-20T22:30:00+00:00'),
            ({'guest_count': 0, 'end_date': '2030-06-21T00:30-0500'}, 0, '2030-06-21T00:30:00-05:00'),
            ({'steps': {'step1': {'guest_count': 0}}, 'guest_count': 99}, 0, None),
            ({'steps': [], 'step1': None, 'guest_count': True, 'end_date': {}}, None, None),
            ([], None, None),
        ]
        for bad in [-1, 2.5, '2.5', {}, [], '', 'unknown']:
            cases.append(({'guest_count': bad, 'end_date': '2030-06-21'}, None, None))
        for bad in ['2030-02-30T12:00', '2030-06-21T00:30+04:99', True]:
            cases.append(({'end_date': bad}, None, None))
        for payload, guests, end in cases:
            with self.subTest(payload=payload):
                draft = EventDraft.objects.create(organizer=self.owner, current_step='step1', data=payload)
                row = MyEventSummarySerializer(draft).data
                self.assertEqual(row['guest_count'], guests)
                self.assertEqual(row['scheduled_end_at'], end)
                self.assertIsNone(row['reserved_ticket_count'])
        draft.status = 'published'
        draft.data = {'published_event_id': self.event().pk}
        draft.save()
        self.assertIsNone(MyEventSummarySerializer(draft).data['reserved_ticket_count'])

    @override_settings(TIME_ZONE='Africa/Johannesburg')
    def test_event_end_requires_both_saved_components(self):
        event = self.event(guest_count=12, end_date=date(2030, 6, 21), end_time=time(1, 30))
        row = self.listing()['published'][0]
        self.assertEqual(row['guest_count'], 12)
        self.assertEqual(row['scheduled_end_at'], '2030-06-21T01:30:00+02:00')
        event.end_time = None
        self.assertIsNone(MyEventSummarySerializer(event).data['scheduled_end_at'])
        event.end_time = time(1, 30)
        event.end_date = None
        event.guest_count = None
        row = MyEventSummarySerializer(event).data
        self.assertIsNone(row['scheduled_end_at'])
        self.assertIsNone(row['guest_count'])

    @override_settings(TIME_ZONE='UTC')
    def test_published_end_uses_same_owner_source_instant_without_overriding_edits(self):
        event = self.event(
            start_date=datetime.fromisoformat('2030-06-20T16:00Z'),
            end_date=date(2030, 6, 20),
            end_time=time(0, 30),
        )
        payload = {'published_event_id': event.pk, 'steps': {'step1': {
            'start_date': '2030-06-20T16:00Z',
            'end_date': '2030-06-20T22:30Z', 'end_time': '00:30',
        }}}
        EventDraft.objects.create(organizer=self.other, status='published', data=payload)
        self.assertEqual(self.listing()['published'][0]['scheduled_end_at'], '2030-06-20T00:30:00+00:00')
        draft = EventDraft.objects.create(organizer=self.owner, status='published', data=payload)
        self.assertEqual(self.listing()['published'][0]['scheduled_end_at'], '2030-06-20T22:30:00+00:00')
        Event.objects.filter(pk=event.pk).update(end_time=time(21, 15))
        self.assertEqual(self.listing()['published'][0]['scheduled_end_at'], '2030-06-20T21:15:00+00:00')
        Event.objects.filter(pk=event.pk).update(end_time=time(0, 30))
        EventDraft.objects.create(organizer=self.owner, status='published', data=payload)
        self.assertEqual(self.listing()['published'][0]['scheduled_end_at'], '2030-06-20T00:30:00+00:00')
        self.assertTrue(EventDraft.objects.filter(pk=draft.pk).exists())
