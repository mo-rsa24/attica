from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import Event

from .models import Booking, BookingRequest, Category, Service, Vendor, VendorPost


class OwnersChangeVendorRecordsTests(TestCase):
    def setUp(self):
        users = get_user_model().objects
        self.owner = users.create_user(username="listing_owner", password="pw12345!")
        self.booker = users.create_user(username="listing_booker", password="pw12345!")
        self.stranger = users.create_user(username="listing_stranger", password="pw12345!")
        self.admin = users.create_user(username="listing_admin", password="pw12345!", is_staff=True)

        self.category = Category.objects.create(name="Catering")
        self.vendor = self._vendor("Owned Vendor", self.owner)
        self.service = self._service(self.vendor)
        self.post = VendorPost.objects.create(vendor=self.vendor, image="posts/a.png", caption="Original")
        day = timezone.localdate() + timedelta(days=30)
        event = Event.objects.create(
            user=self.booker,
            organizer=self.booker,
            name="Listing Event",
            date=day,
            status="published",
            is_draft=False,
        )
        self.booking = Booking.objects.create(
            event=event,
            user=self.booker,
            service=self.service,
            start_date=day,
            end_date=day,
            timeslot="morning",
        )
        self.booking_request = BookingRequest.objects.create(
            user=self.booker,
            service=self.service,
            start_date=day,
            end_date=day,
            guests=2,
        )
        self.client = APIClient(raise_request_exception=False)

    def _vendor(self, name, user):
        return Vendor.objects.create(
            user=user,
            name=name,
            category=self.category,
            price_range=100,
            description="A vendor",
            portfolio="portfolio/a.png",
        )

    def _service(self, vendor):
        return Service.objects.create(
            name="Original",
            category=self.category,
            image="service/a.png",
            vendor=vendor,
            number_of_guests=10,
        )

    def _targets(self):
        vendor_id = self.vendor.id
        return {
            "vendor": (f"/api/vendors/vendors/{vendor_id}/", {"name": "Changed"}, self.vendor, "name"),
            "service": (f"/api/vendors/services/{self.service.id}/", {"name": "Changed"}, self.service, "name"),
            "post": (f"/api/vendors/vendors/{vendor_id}/posts/{self.post.id}/", {"caption": "Changed"}, self.post, "caption"),
            "booking": (f"/api/vendors/vendors/{vendor_id}/bookings/{self.booking.id}/", {"timeslot": "evening"}, self.booking, "timeslot"),
            "booking request": (
                f"/api/vendors/vendors/{vendor_id}/booking-requests/{self.booking_request.id}/",
                {"guests": 9},
                self.booking_request,
                "guests",
            ),
        }

    def test_a_stranger_gets_403_changing_or_deleting_each_record(self):
        self.client.force_authenticate(self.stranger)
        for kind, (url, change, record, field) in self._targets().items():
            before = getattr(record, field)
            with self.subTest(kind=kind, method="PATCH"):
                self.assertEqual(self.client.patch(url, change, format="json").status_code, 403)
                record.refresh_from_db()
                self.assertEqual(getattr(record, field), before)
            with self.subTest(kind=kind, method="DELETE"):
                self.assertEqual(self.client.delete(url).status_code, 403)
                self.assertTrue(type(record).objects.filter(pk=record.pk).exists())

    def test_the_owner_can_change_each_record(self):
        self.client.force_authenticate(self.owner)
        for kind, (url, change, record, field) in self._targets().items():
            with self.subTest(kind=kind):
                self.assertEqual(self.client.patch(url, change, format="json").status_code, 200)
                record.refresh_from_db()
                self.assertEqual(getattr(record, field), next(iter(change.values())))

    def test_the_owner_can_delete_each_record(self):
        self.client.force_authenticate(self.owner)
        targets = self._targets()
        for kind in ["booking request", "booking", "post", "service", "vendor"]:
            url, _change, record, _field = targets[kind]
            with self.subTest(kind=kind):
                self.assertEqual(self.client.delete(url).status_code, 204)
                self.assertFalse(type(record).objects.filter(pk=record.pk).exists())

    def test_a_vendor_owner_without_the_provider_role_keeps_their_vendor(self):
        self.client.force_authenticate(self.owner)

        response = self.client.patch(f"/api/vendors/vendors/{self.vendor.id}/", {"name": "Changed"}, format="json")

        self.assertEqual(response.status_code, 200)
        self.vendor.refresh_from_db()
        self.assertEqual(self.vendor.user, self.owner)

    def test_the_person_who_booked_can_change_their_booking_and_request(self):
        self.client.force_authenticate(self.booker)
        targets = self._targets()
        for kind in ["booking", "booking request"]:
            url, change, _record, _field = targets[kind]
            with self.subTest(kind=kind):
                self.assertEqual(self.client.patch(url, change, format="json").status_code, 200)

    def test_an_admin_can_change_without_taking_ownership(self):
        self.client.force_authenticate(self.admin)
        for kind, (url, change, _record, _field) in self._targets().items():
            with self.subTest(kind=kind):
                self.assertEqual(self.client.patch(url, change, format="json").status_code, 200)
        self.vendor.refresh_from_db()
        self.assertEqual(self.vendor.user, self.owner)

    def test_only_an_admin_can_change_a_vendor_with_no_owner(self):
        ownerless = self._vendor("Ownerless Vendor", None)
        url = f"/api/vendors/vendors/{ownerless.id}/"

        self.client.force_authenticate(self.stranger)
        self.assertEqual(self.client.patch(url, {"name": "Changed"}, format="json").status_code, 403)
        self.assertEqual(self.client.delete(url).status_code, 403)

        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.patch(url, {"name": "Changed"}, format="json").status_code, 200)

    def test_a_stranger_cannot_add_a_post_to_someone_elses_vendor(self):
        self.client.force_authenticate(self.stranger)

        response = self.client.post(f"/api/vendors/vendors/{self.vendor.id}/posts/", {"caption": "Spam"}, format="json")

        self.assertEqual(response.status_code, 403)
        self.assertEqual(self.vendor.posts.count(), 1)

    def test_vendor_bookings_lists_need_a_login(self):
        for path in ["bookings", "booking-requests"]:
            with self.subTest(path=path):
                response = self.client.get(f"/api/vendors/vendors/{self.vendor.id}/{path}/")
                self.assertEqual(response.status_code, 401)

    def test_public_reads_and_likes_keep_working(self):
        self.assertEqual(self.client.get(f"/api/vendors/vendors/{self.vendor.id}/").status_code, 200)
        self.assertEqual(self.client.get(f"/api/vendors/services/{self.service.id}/").status_code, 200)
        self.assertEqual(self.client.get(f"/api/vendors/vendors/{self.vendor.id}/posts/").status_code, 200)

        self.client.force_authenticate(self.stranger)
        response = self.client.post(f"/api/vendors/services/{self.service.id}/like/")

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["liked"])

    def _listed_ids(self, path):
        response = self.client.get(f"/api/vendors/vendors/{self.vendor.id}/{path}/")
        self.assertEqual(response.status_code, 200)
        return {row["id"] for row in response.data}

    def _records_on_another_vendor(self):
        other_owner = get_user_model().objects.create_user(username="listing_other_owner", password="pw12345!")
        other_service = self._service(self._vendor("Other Vendor", other_owner))
        day = self.booking.start_date
        booking = Booking.objects.create(
            event=self.booking.event, user=self.stranger, service=other_service, start_date=day, end_date=day,
        )
        booking_request = BookingRequest.objects.create(
            user=self.stranger, service=other_service, start_date=day, end_date=day, guests=1,
        )
        return other_owner, booking, booking_request

    def test_a_stranger_lists_no_vendor_bookings(self):
        self.client.force_authenticate(self.stranger)

        self.assertEqual(self._listed_ids("bookings"), set())
        self.assertEqual(self._listed_ids("booking-requests"), set())

    def test_the_person_who_booked_lists_only_their_own(self):
        _other_owner, other_booking, other_request = self._records_on_another_vendor()

        self.client.force_authenticate(self.booker)
        self.assertEqual(self._listed_ids("bookings"), {self.booking.id})
        self.assertEqual(self._listed_ids("booking-requests"), {self.booking_request.id})

        self.client.force_authenticate(self.stranger)
        self.assertEqual(self._listed_ids("bookings"), {other_booking.id})
        self.assertEqual(self._listed_ids("booking-requests"), {other_request.id})

    def test_a_vendor_owner_lists_only_bookings_on_their_services(self):
        other_owner, other_booking, other_request = self._records_on_another_vendor()

        self.client.force_authenticate(self.owner)
        self.assertEqual(self._listed_ids("bookings"), {self.booking.id})
        self.assertEqual(self._listed_ids("booking-requests"), {self.booking_request.id})

        self.client.force_authenticate(other_owner)
        self.assertEqual(self._listed_ids("bookings"), {other_booking.id})
        self.assertEqual(self._listed_ids("booking-requests"), {other_request.id})

    def test_an_admin_lists_every_vendor_booking(self):
        _other_owner, other_booking, other_request = self._records_on_another_vendor()

        self.client.force_authenticate(self.admin)

        self.assertEqual(self._listed_ids("bookings"), {self.booking.id, other_booking.id})
        self.assertEqual(self._listed_ids("booking-requests"), {self.booking_request.id, other_request.id})

    def test_a_stranger_cannot_read_one_booking_or_request(self):
        targets = self._targets()
        self.client.force_authenticate(self.stranger)

        for kind in ["booking", "booking request"]:
            with self.subTest(kind=kind):
                self.assertEqual(self.client.get(targets[kind][0]).status_code, 403)

    def test_the_booker_owner_and_admin_can_read_one_booking_or_request(self):
        targets = self._targets()

        for user in [self.booker, self.owner, self.admin]:
            self.client.force_authenticate(user)
            for kind in ["booking", "booking request"]:
                with self.subTest(user=user.username, kind=kind):
                    self.assertEqual(self.client.get(targets[kind][0]).status_code, 200)
