from datetime import timedelta

from django.test import TestCase
from django.utils import timezone

from events.models import Event
from notifications.models import Notification
from notifications.serializers import NotificationSerializer
from users.models import CustomUser

from .models import AvailabilitySlot, Booking, BookingRequest, MarketplaceResource, OutboxEvent
from .services import _dispatch_notification_for_event, accept_counter


class BookingNotificationLinkTests(TestCase):
    def setUp(self):
        self.organizer = CustomUser.objects.create_user(username="link_organizer", password="pw12345!")
        self.provider = CustomUser.objects.create_user(username="link_provider", password="pw12345!")
        self.resource = MarketplaceResource.objects.create(
            owner=self.provider,
            resource_type=MarketplaceResource.ResourceType.VENDOR,
            display_name="Link Vendor",
            timezone="UTC",
            city="Johannesburg",
            is_active=True,
        )
        self.start = timezone.now() + timedelta(days=30)
        self.end = self.start + timedelta(hours=4)
        self.event = Event.objects.create(
            user=self.organizer,
            organizer=self.organizer,
            name="Link Event",
            date=self.start.date(),
            status="published",
            is_draft=False,
        )
        self.request_with_same_number = self._request(BookingRequest.Status.DECLINED)
        self.booking = Booking.objects.create(
            id=self.request_with_same_number.id,
            event=self.event,
            organizer=self.organizer,
            resource=self.resource,
            start_at=self.start,
            end_at=self.end,
            status=Booking.Status.CONFIRMED,
            source=next(value for value in Booking.Source.values if value != Booking.Source.REQUEST),
        )

    def _request(self, status, **extra):
        return BookingRequest.objects.create(
            event=self.event,
            organizer=self.organizer,
            resource=self.resource,
            requested_start_at=self.start,
            requested_end_at=self.end,
            status=status,
            expires_at=timezone.now() + timedelta(hours=48),
            **extra,
        )

    def _dispatch(self, event_type, payload):
        _dispatch_notification_for_event(
            OutboxEvent.objects.create(
                event_type=event_type,
                aggregate_type="booking",
                aggregate_id=str(payload.get("booking_id") or payload.get("request_id")),
                payload=payload,
            )
        )

    def _link_for(self, recipient):
        notification = Notification.objects.filter(recipient=recipient).order_by("-id").first()
        return NotificationSerializer(notification).data["deep_link"]

    def test_the_two_records_really_share_a_number(self):
        self.assertEqual(self.booking.id, self.request_with_same_number.id)

    def test_an_approved_request_with_a_booking_opens_the_booking(self):
        approved = self._request(BookingRequest.Status.APPROVED)

        self._dispatch("request.approved", {"request_id": approved.id, "booking_id": self.booking.id})

        self.assertEqual(self._link_for(self.organizer), f"/booking-detail/{self.booking.id}")

    def test_a_new_confirmed_booking_opens_the_booking(self):
        self._dispatch("booking.confirmed", {"booking_id": self.booking.id})

        self.assertEqual(self._link_for(self.provider), f"/booking-detail/{self.booking.id}")

    def test_a_cancelled_booking_opens_the_booking(self):
        Booking.objects.filter(id=self.booking.id).update(
            status=Booking.Status.CANCELLED,
            cancelled_by=self.organizer,
        )

        self._dispatch("booking.cancelled", {"booking_id": self.booking.id})

        self.assertEqual(self._link_for(self.provider), f"/booking-detail/{self.booking.id}")

    def test_a_rescheduled_booking_opens_the_booking_for_both_people(self):
        self._dispatch("booking.rescheduled", {"booking_id": self.booking.id})

        self.assertEqual(self._link_for(self.organizer), f"/booking-detail/{self.booking.id}")
        self.assertEqual(self._link_for(self.provider), f"/booking-detail/{self.booking.id}")

    def test_an_accepted_counter_opens_the_booking_it_created(self):
        counter_start = self.start + timedelta(days=1)
        counter_end = counter_start + timedelta(hours=4)
        AvailabilitySlot.objects.create(
            resource=self.resource,
            start_at=counter_start,
            end_at=counter_end,
            capacity_total=1,
        )
        countered = self._request(
            BookingRequest.Status.COUNTER_PROPOSED,
            counter_start_at=counter_start,
            counter_end_at=counter_end,
        )

        _request, booking = accept_counter(organizer=self.organizer, booking_request=countered)

        self.assertEqual(self._link_for(self.provider), f"/booking-detail/{booking.id}")

    def test_a_notification_about_a_request_still_opens_the_request(self):
        waiting = self._request(BookingRequest.Status.PENDING)

        self._dispatch("request.created", {"request_id": waiting.id})

        self.assertEqual(self._link_for(self.provider), f"/bookings/{waiting.id}")

    def test_an_approved_request_with_no_booking_yet_has_no_booking_link(self):
        approved = self._request(BookingRequest.Status.APPROVED)

        self._dispatch("request.approved", {"request_id": approved.id, "booking_id": None})

        self.assertIsNone(self._link_for(self.organizer))
