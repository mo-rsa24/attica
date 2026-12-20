from django.contrib.auth import get_user_model
from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext
from scheduling.models import MarketplaceResource
from .models import Location
from .serializers import VenueSerializer, PopularVenueSerializer, LocationMapSerializer, LocationSerializer


class BookableTests(TestCase):
    def test_status_and_constant_list_queries(self):
        owner = get_user_model().objects.create(username='venue-owner')
        venues = [Location.objects.create(owner=owner, name=str(i), address='Road', capacity=10) for i in range(10)]
        for venue, active in [(venues[0], True), (venues[2], False)]:
            MarketplaceResource.objects.create(owner=owner, venue=venue, resource_type='venue', is_active=active, display_name=venue.name)
        for serializer in (VenueSerializer, PopularVenueSerializer, LocationMapSerializer, LocationSerializer):
            with self.subTest(serializer=serializer.__name__):
                with CaptureQueriesContext(connection) as single:
                    serializer(Location.objects.filter(pk=venues[0].pk), many=True).data
                with CaptureQueriesContext(connection) as multiple:
                    data = serializer(Location.objects.order_by('pk'), many=True).data
                self.assertEqual(data[0].get('bookable'), True)
                self.assertEqual(data[0].get('bookable_reason'), '')
                for item in data[1:]:
                    self.assertEqual(item.get('bookable'), False)
                    self.assertEqual(item.get('bookable_reason'), 'Not on Attica yet')
                self.assertLessEqual(len(multiple), len(single))
