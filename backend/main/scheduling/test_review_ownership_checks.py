from datetime import timedelta

from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from events.models import Event
from users.models import CustomUser, Role

from .models import Booking, MarketplaceResource, Review


class ReviewOwnershipChecksTests(APITestCase):
    def setUp(self):
        self.author = CustomUser.objects.create_user(username="review_author")
        self.provider = CustomUser.objects.create_user(username="review_provider")
        self.stranger = CustomUser.objects.create_user(username="review_stranger")
        self.admin = CustomUser.objects.create_user(username="review_admin", is_staff=True)
        event = Event.objects.create(
            user=self.author, organizer=self.author, name="Review event",
            date=timezone.localdate(),
        )
        self.resource = MarketplaceResource.objects.create(
            owner=self.provider, resource_type="venue", display_name="Review venue",
        )
        start = timezone.now() - timedelta(days=2)
        bookings = [Booking.objects.create(
            event=event, organizer=self.author, resource=self.resource,
            start_at=start, end_at=start + timedelta(hours=2),
            status=Booking.Status.COMPLETED, source=Booking.Source.REQUEST,
        ) for _ in range(2)]
        self.booking, self.other_booking = bookings
        self.review = Review.objects.create(
            booking=self.booking, reviewer=self.author, reviewee=self.provider,
            resource=self.resource, rating=5, comment="Original",
        )
        self.url = f"/api/scheduling/reviews/{self.review.pk}/"
        self.client.force_authenticate(self.author)

    def assert_write_denied(self, user, method):
        self.client.force_authenticate(user)
        before = Review.objects.values().get(pk=self.review.pk)
        response = getattr(self.client, method)(
            self.url, {"booking": self.booking.pk, "rating": 1, "comment": "Changed"},
            format="json",
        )
        self.assertEqual(response.status_code, 403, response.data)
        self.assertEqual(Review.objects.values().get(pk=self.review.pk), before)

    def test_stranger_patch_is_denied(self):
        self.assert_write_denied(self.stranger, "patch")

    def test_stranger_put_is_denied(self):
        self.assert_write_denied(self.stranger, "put")

    def test_stranger_delete_is_denied(self):
        self.assert_write_denied(self.stranger, "delete")

    def test_reviewee_cannot_change_or_delete_review(self):
        for method in ("patch", "put", "delete"):
            with self.subTest(method=method):
                self.assert_write_denied(self.provider, method)

    def test_unauthorized_update_is_denied_before_validation(self):
        self.client.force_authenticate(self.stranger)
        before = Review.objects.values().get(pk=self.review.pk)
        response = self.client.put(self.url, {"rating": 0}, format="json")
        self.assertEqual(response.status_code, 403, response.data)
        self.assertEqual(Review.objects.values().get(pk=self.review.pk), before)

    def assert_update_allowed(self, method):
        response = getattr(self.client, method)(
            self.url, {"booking": self.booking.pk, "rating": 4, "comment": "Updated"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        self.review.refresh_from_db()
        self.assertEqual(self.review.rating, 4)
        self.assertEqual(self.review.comment, "Updated")
        self.assertEqual(self.review.booking_id, self.booking.pk)
        self.assertEqual(self.review.reviewer_id, self.author.pk)
        self.assertEqual(self.review.reviewee_id, self.provider.pk)
        self.assertEqual(self.review.resource_id, self.resource.pk)

    def test_author_patch_without_booking(self):
        response = self.client.patch(self.url, {"rating": 4}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        self.review.refresh_from_db()
        self.assertEqual(self.review.rating, 4)
        self.assertEqual(self.review.booking_id, self.booking.pk)

    def test_author_put_with_same_booking(self):
        self.assert_update_allowed("put")

    def test_author_and_admin_cannot_move_review(self):
        for user in (self.author, self.admin):
            self.client.force_authenticate(user)
            for method in ("patch", "put"):
                with self.subTest(user=user.username, method=method):
                    before = Review.objects.values().get(pk=self.review.pk)
                    response = getattr(self.client, method)(
                        self.url, {"booking": self.other_booking.pk, "rating": 1},
                        format="json",
                    )
                    self.assertEqual(response.status_code, 400, response.data)
                    self.assertIn("booking", response.data)
                    self.assertEqual(Review.objects.values().get(pk=self.review.pk), before)

    def test_author_delete(self):
        response = self.client.delete(self.url)
        self.assertEqual(response.status_code, 204)
        self.assertFalse(Review.objects.filter(pk=self.review.pk).exists())

    def test_admin_update_and_delete(self):
        self.client.force_authenticate(self.admin)
        self.assert_update_allowed("patch")
        self.assert_update_allowed("put")
        response = self.client.delete(self.url)
        self.assertEqual(response.status_code, 204)
        self.assertFalse(Review.objects.filter(pk=self.review.pk).exists())

    @override_settings(CACHES={
        "default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"},
    })
    def test_scheduling_role_admin_update_and_delete(self):
        role, _ = Role.objects.get_or_create(name="ADMIN")
        self.stranger.roles.add(role)
        self.client.force_authenticate(self.stranger)
        self.assert_update_allowed("patch")
        response = self.client.delete(self.url)
        self.assertEqual(response.status_code, 204)
        self.assertFalse(Review.objects.filter(pk=self.review.pk).exists())

    def test_create_for_completed_booking_for_both_sides(self):
        for user, reviewee, reviewer_type, resource in (
            (self.author, self.provider, Review.ReviewerType.ORGANIZER, self.resource),
            (self.provider, self.author, Review.ReviewerType.PROVIDER, None),
        ):
            with self.subTest(reviewer_type=reviewer_type):
                self.client.force_authenticate(user)
                booking = Booking.objects.create(
                    event=self.booking.event, organizer=self.author, resource=self.resource,
                    start_at=self.booking.start_at, end_at=self.booking.end_at,
                    status=Booking.Status.COMPLETED, source=Booking.Source.REQUEST,
                )
                response = self.client.post(
                    "/api/scheduling/reviews/",
                    {"booking": booking.pk, "rating": 5, "comment": "Great"},
                    format="json",
                )
                self.assertEqual(response.status_code, 201, response.data)
                review = Review.objects.get(pk=response.data["id"])
                self.assertEqual(review.booking, booking)
                self.assertEqual(review.reviewer, user)
                self.assertEqual(review.reviewee, reviewee)
                self.assertEqual(review.reviewer_type, reviewer_type)
                self.assertEqual(review.resource, resource)
                self.assertEqual(review.rating, 5)

    def test_others_can_still_list_and_retrieve(self):
        for user in (self.stranger, self.provider):
            with self.subTest(user=user.username):
                self.client.force_authenticate(user)
                response = self.client.get(self.url)
                self.assertEqual(response.status_code, 200, response.data)
                self.assertEqual(response.data["id"], self.review.pk)
                response = self.client.get("/api/scheduling/reviews/")
                self.assertEqual(response.status_code, 200, response.data)
                rows = response.data
                if isinstance(rows, dict):
                    rows = rows["results"]
                self.assertIn(self.review.pk, [row["id"] for row in rows])
