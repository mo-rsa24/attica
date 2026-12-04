from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import Artist, ArtistBooking


class ArtistContactDetailsTests(APITestCase):
    """An artist's email and phone belong to the artist. Everyone else uses Messages."""

    def setUp(self):
        users = get_user_model().objects
        self.owner = users.create_user(username='contact-owner', email='owner@example.test')
        self.other = users.create_user(username='contact-other', email='other@example.test')
        self.staff = users.create_user(username='contact-staff', email='staff@example.test', is_staff=True)
        self.artist = Artist.objects.create(
            name='Test Act', owner=self.owner, user=self.owner,
            contact_email='act@example.test', phone_number='000 000 0000',
        )
        self.url = f'/api/artists/artists/{self.artist.id}/'

    def read(self, user=None, url=None):
        self.client.force_authenticate(user)
        response = self.client.get(url or self.url)
        self.assertEqual(response.status_code, 200)
        return response.data

    def assertHidden(self, data):
        self.assertNotIn('contact_email', data)
        self.assertNotIn('phone_number', data)

    def test_signed_out_visitor_gets_no_contact_details(self):
        self.assertHidden(self.read())

    def test_another_user_gets_no_contact_details(self):
        self.assertHidden(self.read(self.other))
        listing = self.read(self.other, '/api/artists/artists/')
        rows = listing['results'] if isinstance(listing, dict) else listing
        for row in rows:
            self.assertHidden(row)

    def test_owner_and_staff_still_get_them(self):
        for user in (self.owner, self.staff):
            data = self.read(user)
            self.assertEqual(data['contact_email'], 'act@example.test')
            self.assertEqual(data['phone_number'], '000 000 0000')

    def test_another_user_cannot_change_the_record(self):
        self.client.force_authenticate(self.other)
        response = self.client.patch(self.url, {'name': 'Renamed'}, format='multipart')
        self.assertEqual(response.status_code, 403)
        self.artist.refresh_from_db()
        self.assertEqual(self.artist.name, 'Test Act')

    def test_another_user_cannot_delete_the_record(self):
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.delete(self.url).status_code, 403)
        self.assertTrue(Artist.objects.filter(pk=self.artist.pk).exists())

    def test_owner_can_still_change_the_record(self):
        self.client.force_authenticate(self.owner)
        response = self.client.patch(self.url, {'name': 'New Name'}, format='multipart')
        self.assertEqual(response.status_code, 200, response.data)
        self.artist.refresh_from_db()
        self.assertEqual(self.artist.name, 'New Name')
        self.assertEqual(self.artist.contact_email, 'act@example.test')
