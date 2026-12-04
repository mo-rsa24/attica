from decimal import Decimal

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from artists.models import Artist, ArtistPost
from chat.models import ChatBid, ChatRoom, Message
from events.models import Event
from locations.models import Location, VenueBooking


class Base(APITestCase):
    def setUp(self):
        users = get_user_model().objects
        self.owner = users.create_user(username="ow-owner", email="owner@example.test")
        self.booker = users.create_user(username="ow-booker", email="booker@example.test")
        self.other = users.create_user(username="ow-other", email="other@example.test")
        self.staff = users.create_user(username="ow-staff", email="staff@example.test", is_staff=True)
        self.today = timezone.localdate()

    def as_user(self, user):
        self.client.force_authenticate(user)

    def event_for(self, user, name="Event"):
        return Event.objects.create(user=user, organizer=user, name=name, date=self.today)


class VenueBookingAccessTests(Base):
    url = "/api/locations/venue-bookings/"

    def setUp(self):
        super().setUp()
        self.agent = get_user_model().objects.create_user(username="ow-agent", email="agent@example.test")
        self.venue = Location.objects.create(
            name="Hall", owner=self.owner, agent=self.agent, address="1 St", capacity=10)
        self.event = self.event_for(self.booker)
        self.booking = VenueBooking.objects.create(
            location=self.venue, user=self.booker, event=self.event,
            start_date=self.today, end_date=self.today,
        )
        self.detail = f"{self.url}{self.booking.pk}/"

    def new(self, **extra):
        return {
            "location": self.venue.pk, "event": self.event.pk,
            "start_date": str(self.today), "end_date": str(self.today), **extra,
        }

    def rows(self):
        data = self.client.get(self.url).data
        return data["results"] if isinstance(data, dict) else data

    def test_signed_out_gets_nothing(self):
        self.assertEqual(self.client.get(self.url).status_code, 401)
        self.assertEqual(self.client.patch(self.detail, {"status": "confirmed"}).status_code, 401)
        self.assertEqual(self.client.delete(self.detail).status_code, 401)
        self.assertTrue(VenueBooking.objects.filter(pk=self.booking.pk).exists())

    def test_a_stranger_cannot_see_or_touch_the_booking(self):
        self.as_user(self.other)
        self.assertEqual(len(self.rows()), 0)
        self.assertEqual(self.client.patch(self.detail, {"status": "confirmed"}).status_code, 404)
        self.assertEqual(self.client.delete(self.detail).status_code, 404)

    def test_booker_venue_owner_and_staff_see_it(self):
        for user in (self.booker, self.owner, self.agent, self.staff):
            self.as_user(user)
            self.assertEqual(len(self.rows()), 1, user.username)

    def test_only_the_venue_side_sets_the_status(self):
        self.as_user(self.booker)
        self.assertEqual(self.client.patch(self.detail, {"status": "confirmed"}).status_code, 400)
        for user, status in ((self.owner, "confirmed"), (self.agent, "held"), (self.staff, "cancelled")):
            self.as_user(user)
            self.assertEqual(self.client.patch(self.detail, {"status": status}).status_code, 200)
            self.booking.refresh_from_db()
            self.assertEqual(self.booking.status, status)

    def test_the_venue_may_create_a_confirmed_booking_for_its_own_event(self):
        for user in (self.owner, self.agent):
            self.as_user(user)
            data = self.new(event=self.event_for(user).pk, status="confirmed")
            self.assertEqual(self.client.post(self.url, data, format="json").status_code, 201)
            action = f"/api/locations/locations/{self.venue.pk}/book/"
            self.assertEqual(self.client.post(action, data, format="json").status_code, 201)

    def test_naming_your_own_venue_in_the_body_does_not_confirm_at_another(self):
        mine = Location.objects.create(name="Mine", owner=self.booker, address="2 St", capacity=5)
        self.as_user(self.booker)
        action = f"/api/locations/locations/{self.venue.pk}/book/"
        data = self.new(location=mine.pk, status="confirmed")
        self.assertEqual(self.client.post(action, data, format="json").status_code, 400)

    def test_creating_uses_the_caller_and_their_own_event(self):
        self.as_user(self.booker)
        response = self.client.post(self.url, self.new(user=self.other.pk), format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(VenueBooking.objects.get(pk=response.data["id"]).user, self.booker)
        self.as_user(self.other)
        self.assertEqual(self.client.post(self.url, self.new(), format="json").status_code, 400)
        action = f"/api/locations/locations/{self.venue.pk}/book/"
        self.assertEqual(self.client.post(action, self.new(), format="json").status_code, 400)
        self.as_user(self.booker)
        self.assertEqual(self.client.post(action, self.new(), format="json").status_code, 201)
        self.assertEqual(
            self.client.post(action, self.new(status="confirmed"), format="json").status_code, 400)


class ArtistPostAccessTests(Base):
    def setUp(self):
        super().setUp()
        # Two different accounts, so each half of the rule is proven on its own.
        self.artist = Artist.objects.create(name="Act", owner=self.owner, user=self.booker)
        self.post = ArtistPost.objects.create(artist=self.artist, content="mine")
        self.url = f"/api/artists/artists/{self.artist.pk}/posts/"

    def test_a_stranger_cannot_post_edit_or_delete(self):
        self.as_user(self.other)
        self.assertEqual(self.client.post(self.url, {"content": "not me"}).status_code, 403)
        self.assertEqual(
            self.client.patch(f"{self.url}{self.post.pk}/", {"content": "x"}).status_code, 403)
        self.assertEqual(self.client.delete(f"{self.url}{self.post.pk}/").status_code, 403)
        self.post.refresh_from_db()
        self.assertEqual(self.post.content, "mine")
        self.assertEqual(ArtistPost.objects.count(), 1)

    def test_the_artist_and_staff_still_can_and_anyone_can_read(self):
        self.assertEqual(self.client.get(self.url).status_code, 200)
        for user in (self.owner, self.booker, self.staff):
            self.as_user(user)
            created = self.client.post(self.url, {"content": "new"})
            self.assertEqual(created.status_code, 201, user.username)
            detail = f"{self.url}{created.data['id']}/"
            self.assertEqual(self.client.patch(detail, {"content": "x"}).status_code, 200)
            self.assertEqual(ArtistPost.objects.get(pk=created.data["id"]).content, "x")
            self.assertEqual(self.client.delete(detail).status_code, 204)


class ChatBidRoomTests(Base):
    def setUp(self):
        super().setUp()
        self.mine = ChatRoom.objects.create(organizer=self.booker, vendor=self.owner)
        theirs = ChatRoom.objects.create(organizer=self.other, vendor=self.owner)
        self.foreign = self.bid(theirs)
        self.own = self.bid(self.mine)

    def bid(self, room):
        return ChatBid.objects.create(
            room=room, organizer=room.organizer, vendor=room.vendor,
            amount=Decimal("1234"), notes="private note",
        )

    def send(self, bid):
        self.as_user(self.booker)
        return self.client.post(
            f"/api/chat/rooms/{self.mine.pk}/messages/",
            {"text": "hi", "bid": bid.pk, "message_type": "bid"}, format="json",
        )

    def test_a_bid_from_another_room_is_refused(self):
        response = self.send(self.foreign)
        self.assertEqual(response.status_code, 400, response.data)
        self.assertNotIn("private note", str(response.data))
        self.assertFalse(Message.objects.filter(bid=self.foreign).exists())

    def test_a_bid_from_this_room_still_sends(self):
        self.assertEqual(self.send(self.own).status_code, 201)


class PublicProfileEmailTests(Base):
    def read(self, user):
        self.as_user(user)
        response = self.client.get(f"/api/accounts/users/{self.owner.pk}/")
        self.assertEqual(response.status_code, 200)
        return response.data

    def test_email_is_for_the_account_holder_and_staff(self):
        for user in (None, self.other):
            data = self.read(user)
            self.assertNotIn("email", data)
            self.assertEqual(data["username"], "ow-owner")
        for user in (self.owner, self.staff):
            self.assertEqual(self.read(user)["email"], "owner@example.test")


class EventOrganizerTests(Base):
    def create(self, **extra):
        self.as_user(self.booker)
        return self.client.post("/events/", {"name": "x", "date": str(self.today), **extra}, format="json")

    def test_cannot_name_another_user(self):
        for field in ("organizer", "partner_user"):
            response = self.create(**{field: self.other.pk})
            self.assertEqual(response.status_code, 400, field)
            self.assertIn(field, response.data)
        self.assertFalse(Event.objects.exists())

    def test_can_name_yourself_or_nobody(self):
        self.assertEqual(self.create().status_code, 201)
        self.assertEqual(self.create(organizer=self.booker.pk).status_code, 201)

    def test_cannot_hand_an_existing_event_to_another_user(self):
        event = self.event_for(self.booker)
        self.as_user(self.booker)
        url = f"/events/{event.pk}/"
        self.assertEqual(self.client.patch(url, {"organizer": self.other.pk}, format="json").status_code, 400)
        self.assertEqual(self.client.patch(url, {"organizer": self.booker.pk}, format="json").status_code, 200)
