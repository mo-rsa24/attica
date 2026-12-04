from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from events.models import Event
from locations.models import Location


class GlobalSearchEventTests(APITestCase):
    """Search is public: it must answer, and it must only find published events."""

    def setUp(self):
        owner = get_user_model().objects.create_user(username='search-owner', email='search@example.test')
        hall = Location.objects.create(name='Marula Hall', address='9 Sample Street', capacity=100, owner=owner)
        common = dict(user=owner, organizer=owner, date=timezone.now().date(), location=hall)
        self.published = Event.objects.create(name='Kudu Night', status='published', is_draft=False, **common)
        Event.objects.create(name='Kudu Secret', status='draft', is_draft=True, **common)

    def names(self, query):
        response = self.client.get('/api/search/', {'q': query})
        self.assertEqual(response.status_code, 200, response.content[:300])
        return [event['name'] for event in response.data['events']]

    def test_finds_a_published_event_by_name_and_hides_the_draft(self):
        self.assertEqual(self.names('Kudu'), ['Kudu Night'])

    def test_finds_by_venue_name_and_address(self):
        self.assertEqual(self.names('Marula'), ['Kudu Night'])
        self.assertEqual(self.names('Sample Street'), ['Kudu Night'])

    def test_a_search_with_no_match_is_empty(self):
        self.assertEqual(self.names('zzzz'), [])
