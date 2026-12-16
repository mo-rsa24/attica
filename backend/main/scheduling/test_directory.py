from datetime import timedelta

from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from rest_framework.test import APIClient

from artists.models import Artist, ArtistPortfolioItem
from events.models import Event, EventDraft
from locations.models import Location, LocationImage
from users.models import CustomUser
from vendors.models import Category, Vendor, VendorPost

from .models import (
    AvailabilityException, AvailabilityRule, AvailabilitySlot, Booking,
    BookingRequest, CheckoutSession, MarketplaceResource, ResourcePolicy, Review,
)
from .services import ConflictError, start_checkout_session


class DirectoryTests(TestCase):
    def setUp(self):
        self.user = CustomUser.objects.create_user(username="picker_owner")
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        self.start = (timezone.now() + timedelta(days=14)).replace(hour=10, minute=0, second=0, microsecond=0)
        self.end = self.start + timedelta(hours=2)
        self.window = {"start_at": self.start.isoformat(), "end_at": self.end.isoformat()}

    def resource(self, name="Artist", resource_type="artist", **kwargs):
        return MarketplaceResource.objects.create(
            owner=self.user, resource_type=resource_type, display_name=name, **kwargs,
        )

    def directory(self, **params):
        response = self.client.get("/api/scheduling/directory/", {"resource_type": "artist", **params})
        self.assertEqual(response.status_code, 200, response.data)
        return response.data

    def test_search_precedes_pagination(self):
        for index in range(101):
            self.resource(f"A {index:03}")
        target = self.resource("Zebra")
        result = self.directory(q="zebra")
        self.assertEqual(result["count"], 1)
        self.assertEqual(result["results"][0]["resource_id"], target.id)

    def test_count_and_offset(self):
        resources = [self.resource(f"Artist {index}") for index in range(5)]
        first = self.directory(limit=2)
        second = self.directory(limit=2, offset=2)
        self.assertEqual(first["count"], 5)
        self.assertEqual(second["count"], 5)
        self.assertEqual([row["resource_id"] for row in first["results"]], [r.id for r in resources[:2]])
        self.assertEqual([row["resource_id"] for row in second["results"]], [r.id for r in resources[2:4]])

    def test_guests_only_filters_venues(self):
        for capacity in (20, 100):
            venue = Location.objects.create(owner=self.user, name=str(capacity), address="Public address", capacity=capacity)
            self.resource(str(capacity), "venue", venue=venue)
        self.resource()
        self.assertEqual(self.directory(resource_type="venue", guests=50)["count"], 1)
        self.assertEqual(self.directory(guests=500)["count"], 1)

    def test_private_fields_and_profile_rating_are_not_exposed(self):
        artist = Artist.objects.create(
            name="Artist", owner=self.user, user=self.user, rating=4.9,
            contact_email="private@example.test", phone_number="+27123456789", bio="Public bio",
        )
        resource = self.resource(artist=artist)
        for url in ("/api/scheduling/directory/?resource_type=artist", f"/api/scheduling/directory/{resource.id}/"):
            response = self.client.get(url)
            self.assertEqual(response.status_code, 200)
            self.assertNotIn(artist.contact_email, str(response.data))
            self.assertNotIn(artist.phone_number, str(response.data))
            self.assertNotIn("contact_email", str(response.data))
            self.assertNotIn("phone_number", str(response.data))
            row = response.data["results"][0] if "results" in response.data else response.data
            self.assertIsNone(row["rating"])
            self.assertEqual(row["review_count"], 0)
            self.assertIsNone(row["photo_url"])
            self.assertIsNone(row["free"])
            self.assertIsNone(row["availability"])
            self.assertEqual(row["about"], "Public bio")

    def test_off_platform_only_includes_approved_locations_without_active_resource(self):
        loose = Location.objects.create(owner=self.user, name="Loose", address="Cape", capacity=50, is_approved=True)
        inactive = Location.objects.create(owner=self.user, name="Inactive", address="Cape", capacity=50, is_approved=True)
        active = Location.objects.create(owner=self.user, name="Active", address="Cape", capacity=50, is_approved=True)
        Location.objects.create(owner=self.user, name="Unapproved", address="Cape", capacity=50)
        self.resource("Inactive", "venue", venue=inactive, is_active=False)
        self.resource("Active", "venue", venue=active)
        result = self.directory(resource_type="venue")
        self.assertEqual({row["venue_id"] for row in result["off_platform"]}, {loose.id, inactive.id})
        self.assertEqual([row["venue_id"] for row in result["results"]], [active.id])
        self.assertEqual(self.directory()["off_platform"], [])

    def test_handles_city_price_sort_and_active_filter(self):
        artist = Artist.objects.create(name="Profile", owner=self.user, user=self.user, booking_fee=100)
        priced = self.resource("Z priced", artist=artist, city="Cape Town")
        self.resource("A missing", city="Durban")
        self.resource("Hidden", city="Hidden city", is_active=False)
        for q in ("picker_owner", "@picker_owner", "cape town"):
            self.assertEqual(self.directory(q=q)["results"][0]["resource_id"], priced.id)
        self.assertEqual(self.directory(city="CAPE TOWN")["count"], 1)
        self.assertEqual(self.directory(max_price=99)["count"], 0)
        self.assertEqual(self.directory(max_price=100)["count"], 1)
        for sort in ("price_low", "price_high"):
            self.assertEqual(self.directory(sort=sort)["results"][0]["price"], "100.00")
        self.assertEqual(self.directory(q="priced")["cities"], ["Cape Town", "Durban"])

    def test_detail_photos_for_each_type(self):
        artist = Artist.objects.create(name="Artist", owner=self.user, user=self.user)
        venue = Location.objects.create(owner=self.user, name="Venue", address="Address", capacity=50, image_url="https://example.test/main.jpg")
        vendor = Vendor.objects.create(name="Vendor", user=self.user, category=Category.objects.create(name="Service"), price_range=50, description="Public service")
        resources = [self.resource(artist=artist), self.resource("Venue", "venue", venue=venue), self.resource("Vendor", "vendor", vendor=vendor)]
        for index in range(12):
            ArtistPortfolioItem.objects.create(artist=artist, image=f"artists/{index}.jpg")
            LocationImage.objects.create(location=venue, image_url=f"https://example.test/{index}.jpg")
            VendorPost.objects.create(vendor=vendor, image=f"vendors/{index}.jpg")
        for resource in resources:
            response = self.client.get(f"/api/scheduling/directory/{resource.id}/")
            self.assertEqual(response.status_code, 200)
            self.assertEqual(len(response.data["photos"]), 9)
            self.assertTrue(all(response.data["photos"]))
            self.assertEqual(response.data["handle"], self.user.username)

    def test_authentication_validation_and_inactive_detail(self):
        inactive = self.resource(is_active=False)
        self.assertEqual(self.client.get(f"/api/scheduling/directory/{inactive.id}/").status_code, 404)
        for params in ({}, {"resource_type": "other"}, {"resource_type": "artist", "limit": 51}, {"resource_type": "artist", "offset": -1}, {"resource_type": "artist", "free": "true"}):
            self.assertEqual(self.client.get("/api/scheduling/directory/", params).status_code, 400)
        self.client.force_authenticate(None)
        self.assertIn(self.client.get("/api/scheduling/directory/?resource_type=artist").status_code, (401, 403))
    def slot(self, resource, **kwargs):
        return AvailabilitySlot.objects.create(resource=resource, **{
            "start_at": self.start, "end_at": self.end, "capacity_total": 1, **kwargs,
        })

    def states(self):
        return {row["resource_id"]: row["availability"] for row in self.directory(**self.window)["results"]}

    def accepted(self, resource):
        draft = EventDraft.objects.create(organizer=self.user)
        ResourcePolicy.objects.get_or_create(resource=resource, defaults={"min_notice_hours": 0})
        request = BookingRequest.objects.create(
            organizer=self.user, event_draft=draft, resource=resource,
            requested_start_at=self.start, requested_end_at=self.end,
            attendee_count=1, status=BookingRequest.Status.APPROVED,
        )
        return draft, request

    def hold(self, draft, request):
        return start_checkout_session(organizer=self.user, event_draft=draft, request_ids=[request.id])[0]

    def test_states_filter_paging_and_detail(self):
        missing = self.resource("A missing")
        full = self.resource("B full")
        self.slot(full, capacity_reserved=1)
        opened = [self.resource("C free"), self.resource("D free")]
        for resource in opened:
            self.slot(resource)
        self.assertEqual(self.states(), {missing.id: "not_listed", full.id: "booked", **{r.id: "free" for r in opened}})
        page = self.directory(**self.window, free=True, limit=1, offset=1)
        self.assertEqual(page["count"], 2)
        self.assertEqual(page["results"][0]["resource_id"], opened[1].id)
        for resource in [missing, full, *opened]:
            response = self.client.get(f"/api/scheduling/directory/{resource.id}/", self.window)
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.data["availability"], self.states()[resource.id])
            self.assertEqual(response.data["free"], resource in opened)

    def test_free_can_be_held_and_booked_is_refused(self):
        resource = self.resource()
        self.slot(resource)
        first = self.accepted(resource)
        second = self.accepted(resource)
        self.assertEqual(self.states()[resource.id], "free")
        self.hold(*first)
        self.assertEqual(self.states()[resource.id], "booked")
        with self.assertRaises(ConflictError):
            self.hold(*second)

    def test_lapsed_hold_reads_free_and_releases_capacity(self):
        resource = self.resource()
        slot = self.slot(resource)
        session = self.hold(*self.accepted(resource))
        past = timezone.now() - timedelta(minutes=1)
        CheckoutSession.objects.filter(pk=session.pk).update(hold_expires_at=past)
        BookingRequest.objects.filter(checkout_session=session).update(draft_hold_expires_at=past)
        self.assertEqual(self.states()[resource.id], "free")
        slot.refresh_from_db()
        self.assertEqual(slot.capacity_reserved, 0)
        session.refresh_from_db()
        self.assertEqual(session.status, CheckoutSession.Status.EXPIRED)

    def test_slot_union_must_cover_whole_window(self):
        resource = self.resource()
        midpoint = self.start + timedelta(hours=1)
        self.slot(resource, end_at=midpoint)
        self.assertEqual(self.states()[resource.id], "not_listed")
        second = self.slot(resource, start_at=midpoint)
        self.assertEqual(self.states()[resource.id], "free")
        second.start_at += timedelta(minutes=1)
        second.save()
        self.assertEqual(self.states()[resource.id], "not_listed")

    def rule(self, resource, **kwargs):
        return AvailabilityRule.objects.create(resource=resource, **{
            "frequency": "daily", "effective_start_date": self.start.date(),
            "local_start_time": self.start.time(), "local_end_time": self.end.time(), **kwargs,
        })

    def test_rules_exceptions_and_materialized_precedence(self):
        resource = self.resource()
        self.rule(resource)
        self.assertEqual(self.states()[resource.id], "free")
        exception = AvailabilityException.objects.create(
            resource=resource, exception_type="blackout",
            start_at=self.end, end_at=self.end + timedelta(hours=1),
        )
        self.assertEqual(self.states()[resource.id], "free")
        exception.start_at -= timedelta(minutes=1)
        exception.save()
        self.assertEqual(self.states()[resource.id], "not_listed")
        other = self.resource("Partial slots")
        self.rule(other)
        self.slot(other, end_at=self.end - timedelta(minutes=1))
        self.assertEqual(self.states()[other.id], "not_listed")
        closed = self.resource("Closed slot")
        self.rule(closed)
        self.slot(closed, is_bookable=False)
        self.assertEqual(self.states()[closed.id], "not_listed")

    def test_booking_conflict_and_rating_rounding(self):
        resource = self.resource()
        self.slot(resource, capacity_total=10)
        event = Event.objects.create(user=self.user, name="Event", date=self.start.date())
        for rating in (4, 4, 5):
            booking = Booking.objects.create(
                event=event, organizer=self.user, resource=resource, start_at=self.start,
                end_at=self.end, status=Booking.Status.CONFIRMED, source=Booking.Source.REQUEST,
            )
            Review.objects.create(booking=booking, reviewer=self.user, resource=resource, rating=rating)
        row = self.directory(**self.window)["results"][0]
        self.assertEqual(row["availability"], "booked")
        self.assertEqual(row["rating"], 4.3)
        Booking.objects.update(status=Booking.Status.CANCELLED)
        self.assertEqual(self.states()[resource.id], "free")

    def test_active_hold_without_slots_and_adjacent_window(self):
        resource = self.resource()
        self.rule(resource)
        self.hold(*self.accepted(resource))
        self.assertEqual(self.states()[resource.id], "booked")
        adjacent = {"start_at": self.end.isoformat(), "end_at": (self.end + timedelta(hours=1)).isoformat()}
        self.assertEqual(self.directory(**adjacent)["results"][0]["availability"], "not_listed")

    def test_request_list_serves_an_artist_photo_as_an_address(self):
        artist = Artist.objects.create(name="A", owner=self.user, user=self.user, profile_image="artist_profiles/a.jpg")
        self.accepted(self.resource(artist=artist))
        response = self.client.get("/api/scheduling/requests/", {"role": "organizer"})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()[0]["resource_image_url"].endswith("/media/artist_profiles/a.jpg"))

    def test_query_count_is_constant_with_five_and_fifty_resources(self):
        counts = []
        for size in (5, 50):
            for index in range(5 if size == 5 else 45):
                resource = self.resource(f"{size} Artist {index}")
                self.slot(resource)
            measurements = []
            for params in ({}, self.window, {**self.window, "free": True}):
                with CaptureQueriesContext(connection) as queries:
                    page = self.directory(limit=50, **params)
                self.assertEqual(page["count"], size)
                self.assertEqual(len(page["results"]), size)
                measurements.append(len(queries))
            counts.append(measurements)
        self.assertEqual(counts[0], counts[1])
