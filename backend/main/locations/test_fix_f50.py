from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIRequestFactory
from .models import Location
from .views import LocationSearchView


class ApprovedSearchTests(TestCase):
    def test_address_search_excludes_unapproved(self):
        owner = get_user_model().objects.create(username='owner')
        approved = Location.objects.create(owner=owner, name='Approved', address='Shared road', capacity=10, is_approved=True)
        Location.objects.create(owner=owner, name='Pending', address='Shared road', capacity=10)
        response = LocationSearchView.as_view()(APIRequestFactory().get('/', {'q': 'Shared'}))
        self.assertEqual([item['id'] for item in response.data], [approved.pk])
