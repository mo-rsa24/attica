"""Synthetic agenda behavior tests; no external services or real data."""
import json
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from uuid import uuid4

from django.apps import apps
from django.contrib.auth import get_user_model
from django.db import close_old_connections, connection
from django.db.models.deletion import ProtectedError
from django.test import TestCase, TransactionTestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .models import Event, EventDraft, RunOfShow
from .publishable import publishable_steps


def item(**changes):
    return {**dict(id=str(uuid4()), title='Evening set', kind='set', starts_at=None,
                   ends_at=None, performer_ref=None, setlist=[]), **changes}


def payload(**changes):
    return {**dict(expected_revision=0, timezone='Africa/Johannesburg', items=[item()],
                   template_applied={'key': 'concert', 'version': 1}), **changes}


class RunOfShowTests(TestCase):
    def setUp(self):
        self.owner = get_user_model().objects.create_user(username='agenda-owner', user_type='organizer')
        self.draft = EventDraft.objects.create(organizer=self.owner, current_step='step1', data={'steps': publishable_steps()})
        self.base = f'/api/events/event-drafts/{self.draft.pk}/'
        self.url = self.base + 'run-of-show/'
        self.client = APIClient()
        self.client.force_authenticate(self.owner)

    def put(self, value, expected=200):
        response = self.client.put(self.url, value, format='json')
        self.assertEqual(response.status_code, expected, response.data)
        self.assertEqual(response['Cache-Control'], 'private, no-store')
        return response.data

    def test_owner_empty_save_reorder_and_publish_retention(self):
        empty = self.client.get(self.url)
        self.assertEqual(empty.data['revision'], 0)
        self.assertIsNone(empty.data['id'])
        self.assertFalse(RunOfShow.objects.exists())
        first = item(setlist=[{'id': str(uuid4()), 'title': 'First'}, {'id': str(uuid4()), 'title': 'Second'}])
        second = item(kind='session')
        saved = self.put(payload(items=[first, second]))
        first['setlist'].reverse()
        edited = self.put(payload(expected_revision=1, items=[second, first]))
        self.assertEqual(edited['id'], saved['id'])
        self.assertEqual(edited['items'], [second, first])
        for _ in range(2):
            published = self.client.post(self.base + 'publish/', {}, format='json')
            self.assertEqual(published.status_code, 200, published.data)
            self.assertEqual(self.client.get(self.url).data, edited)
        event = Event.objects.get(pk=published.data['published_event_id'])
        public = self.client.get(f'/api/events/events/{event.pk}/')
        self.assertNotIn('run_of_show', public.data)
        self.assertNotIn('items', public.data)

    def test_owner_role_and_private_unavailable_responses(self):
        self.put(payload())
        for role in ('organizer', 'attendee', 'artist', 'vendor', 'venue'):
            user = get_user_model().objects.create_user(username='other-' + role, user_type=role, is_staff=True)
            self.client.force_authenticate(user)
            for method in ('get', 'put'):
                response = getattr(self.client, method)(self.url, payload(), format='json')
                self.assertEqual(response.status_code, 404)
                self.assertEqual(response['Cache-Control'], 'private, no-store')
        self.owner.user_type = 'attendee'
        self.owner.save(update_fields=['user_type'])
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.get(self.url).status_code, 404)
        self.client.force_authenticate(None)
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response['Cache-Control'], 'private, no-store')

    def test_saved_agenda_protects_draft_and_owner_deletion(self):
        saved = self.put(payload(items=[]))
        response = self.client.delete(self.base)
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.data['error']['code'], 'agenda_exists')
        with self.assertRaises(ProtectedError):
            self.draft.delete()
        with self.assertRaises(ProtectedError):
            self.owner.delete()
        self.assertEqual(self.client.get(self.url).data, saved)

    def test_local_midnight_overlap_adjoining_and_order(self):
        first = item(starts_at='2027-02-20T23:45:00+02:00', ends_at='2027-02-21T00:30:00+02:00')
        second = item(starts_at='2027-02-21T00:30:00+02:00', ends_at='2027-02-21T01:00:00+02:00')
        saved = self.put(payload(items=[first, second]))
        self.assertEqual(saved['warnings'], [])
        self.assertEqual(saved['items'], [first, second])
        self.assertTrue(RunOfShow.objects.get().items[0]['starts_at'].endswith('+00:00'))
        second['starts_at'] = '2027-02-21T00:15:00+02:00'
        saved = self.put(payload(expected_revision=1, items=[second, first]))
        self.assertEqual([w['code'] for w in saved['warnings']], ['overlap', 'non_chronological_order'])
        self.assertEqual(saved['items'], [second, first])

    def test_timezone_dst_and_explicit_offsets(self):
        for start, end in [('2027-03-14T02:10:00-05:00', '2027-03-14T03:30:00-04:00'),
                           ('2027-02-20T18:00:00', '2027-02-20T19:00:00'),
                           ('2027-02-20T18:00:00+02:00', '2027-02-20T19:00:00+02:00')]:
            self.put(payload(timezone='America/New_York', items=[item(starts_at=start, ends_at=end)]), 400)
        saved = self.put(payload(timezone='America/New_York', items=[item(
            starts_at='2027-11-07T01:15:00-04:00', ends_at='2027-11-07T01:45:00-05:00')]))
        self.assertEqual(saved['items'][0]['ends_at'], '2027-11-07T01:45:00-05:00')
        self.put(payload(expected_revision=1, timezone='UTC'), 400)
        self.assertEqual(self.client.get(self.url).data, saved)

    def test_stale_save_and_provenance_are_atomic(self):
        saved = self.put(payload())
        draft_before = EventDraft.objects.values().get(pk=self.draft.pk)
        self.put(payload(timezone='UTC', template_applied={'key': 'workshop', 'version': 1}), 409)
        self.assertEqual(self.client.get(self.url).data, saved)
        self.assertEqual(EventDraft.objects.values().get(pk=self.draft.pk), draft_before)
        self.put(payload(expected_revision=1, template_applied=None), 400)
        retained = payload(expected_revision=1, items=[])
        del retained['template_applied']
        updated = self.put(retained)
        self.assertEqual(updated['template_applied'], saved['template_applied'])
        self.assertEqual(updated['revision'], 2)

    def test_validation_and_bounds_leave_saved_copy_unchanged(self):
        saved = self.put(payload())
        invalid = [dict(expected_revision=True), dict(expected_revision=-1), dict(expected_revision='1'),
                   dict(timezone='Not/AZone'), dict(timezone='x' * 65), dict(unexpected=True),
                   dict(template_applied={'key': 'unknown', 'version': 1}), dict(items=[item(title='x' * 201)]),
                   dict(items=[item(title=' ')]), dict(items=[item(id='bad')]), dict(items=[item(kind='unknown')]),
                   dict(items=[item(extra=True)]), dict(items=[item(setlist=[{'id': str(uuid4()), 'title': 'x' * 201}])]),
                   dict(items=[item(kind='break', setlist=[{'id': str(uuid4()), 'title': 'Track'}])]),
                   dict(items=[item(starts_at='2027-02-20T20:00:00+02:00')]),
                   dict(items=[item(starts_at='2027-02-20T20:00:00+02:00', ends_at='2027-02-20T19:00:00+02:00')]),
                   dict(items=[item() for _ in range(201)]),
                   dict(items=[item(setlist=[{'id': str(uuid4()), 'title': 'T'} for _ in range(101)])])]
        duplicate = item()
        invalid.append(dict(items=[duplicate, duplicate]))
        track = {'id': str(uuid4()), 'title': 'Track'}
        invalid.append(dict(items=[item(setlist=[track]), item(setlist=[track])]))
        invalid.append(dict(items=[item(setlist=[{'id': str(uuid4()), 'title': 'T'} for _ in range(100)]) for _ in range(11)]))
        for change in invalid:
            with self.subTest(change=str(change)[:100]):
                self.put(payload(expected_revision=1) | change, 400)
                self.assertEqual(self.client.get(self.url).data, saved)
        self.put(payload(expected_revision=1, items=[item(title='T' * 200) for _ in range(200)]))
        tracks = [item(setlist=[{'id': str(uuid4()), 'title': 'T'} for _ in range(100)]) for _ in range(10)]
        self.put(payload(expected_revision=2, items=tracks))
        boundary = json.dumps(payload(expected_revision=3)).encode('utf-8')
        boundary += b' ' * (256 * 1024 - len(boundary))
        response = self.client.put(self.url, boundary, content_type='application/json')
        self.assertEqual(response.status_code, 200, response.data)
        response = self.client.put(self.url, boundary + b' ', content_type='application/json')
        self.assertEqual(response.status_code, 413)
        self.assertEqual(response['Cache-Control'], 'private, no-store')
        self.assertEqual(RunOfShow.objects.get().revision, 4)

    def test_draft_identity_and_track_performer_scopes(self):
        other = get_user_model().objects.create_user(username='event-owner')
        Event.objects.create(pk=self.draft.pk, user=other, organizer=other,
                             name='Unrelated event', date=timezone.localdate())
        performer = {'id': str(uuid4()), 'label': 'P' * 200}
        track = {'id': str(uuid4()), 'title': 'T' * 200}
        first, second = item(performer_ref=performer, setlist=[track]), item(performer_ref=performer)
        saved = self.put(payload(items=[first, second]))
        moved = [item(id=first['id'], performer_ref=performer), item(id=second['id'], setlist=[track])]
        self.put(payload(expected_revision=1, items=moved), 400)
        inconsistent = item(performer_ref={**performer, 'label': 'Different label'})
        self.put(payload(expected_revision=1, items=[first, inconsistent]), 400)
        self.assertEqual(self.client.get(self.url).data, saved)
        self.client.force_authenticate(other)
        self.assertEqual(self.client.get(self.url).status_code, 404)

    def test_workshop_utc_and_malformed_json(self):
        response = self.client.put(self.url, '{', content_type='application/json')
        self.assertEqual(response.status_code, 400)
        saved = self.put(payload(timezone='UTC', template_applied={'key': 'workshop', 'version': 1}, items=[item(kind='session')]))
        self.assertEqual(saved['timezone'], 'UTC')
        self.assertIsNone(saved['items'][0]['performer_ref'])

    def test_agenda_operations_leave_booking_capacity_and_outbox_unchanged(self):
        from scheduling.models import AvailabilitySlot, Booking, CheckoutSession, MarketplaceResource
        from tickets.models import Ticket
        start = timezone.now() + timedelta(days=10)
        resource = MarketplaceResource.objects.create(owner=self.owner, resource_type='vendor', display_name='Synthetic vendor')
        event = Event.objects.create(user=self.owner, organizer=self.owner, name='Synthetic event', date=start.date())
        Booking.objects.create(event=event, organizer=self.owner, resource=resource, start_at=start,
                               end_at=start + timedelta(hours=1), status='confirmed', source='request')
        AvailabilitySlot.objects.create(resource=resource, start_at=start, end_at=start + timedelta(hours=1), capacity_total=10, capacity_reserved=3)
        CheckoutSession.objects.create(organizer=self.owner, event_draft=self.draft, hold_expires_at=start)
        Ticket.objects.create(event=event, buyer=self.owner, quantity=2)
        models = [model for label in ('scheduling', 'notifications', 'tickets') for model in apps.get_app_config(label).get_models()]
        def snapshot():
            return {model._meta.label: list(model.objects.order_by('pk').values()) for model in models}
        before = snapshot()
        self.client.get(self.url)
        self.put(payload())
        self.put(payload(expected_revision=1, items=[]))
        self.put(payload(), 409)
        self.put(payload(expected_revision=2, items=[item(title='')]), 400)
        self.assertEqual(self.client.delete(self.base).status_code, 409)
        self.assertEqual(snapshot(), before)


class RunOfShowConcurrencyTests(TransactionTestCase):
    def test_first_and_existing_revision_have_exactly_one_winner(self):
        if connection.vendor == 'sqlite' and connection.creation.is_in_memory_db(connection.settings_dict['NAME']):
            self.skipTest('SQLite shared-memory test databases use table locks; run this race with file-backed SQLite or PostgreSQL.')
        owner = get_user_model().objects.create_user(username='race-owner', user_type='organizer')
        draft = EventDraft.objects.create(organizer=owner, current_step='step1')
        url = f'/api/events/event-drafts/{draft.pk}/run-of-show/'
        for revision in (0, 1):
            barrier = Barrier(2)
            def write(index):
                close_old_connections()
                try:
                    client = APIClient()
                    client.force_authenticate(get_user_model().objects.get(pk=owner.pk))
                    body = payload(expected_revision=revision, items=[item(title=f'Writer {index}')])
                    barrier.wait(timeout=10)
                    response = client.put(url, body, format='json')
                    return response.status_code, response.data
                finally:
                    close_old_connections()
            with ThreadPoolExecutor(max_workers=2) as pool:
                results = list(pool.map(write, (1, 2)))
            self.assertEqual(sorted(code for code, _ in results), [200, 409])
            winner = next(data for code, data in results if code == 200)
            loser = next(data for code, data in results if code == 409)
            self.assertEqual(loser['error']['current_revision'], revision + 1)
            stored = RunOfShow.objects.get(event_draft=draft)
            self.assertEqual(stored.revision, revision + 1)
            self.assertEqual(stored.items, winner['items'])
