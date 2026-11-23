from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from users.models import Role

from .models import ChatRoom


class ChatSidesFollowRolesTests(TestCase):
    def setUp(self):
        self.organizer = self._user("side_organizer", "organizer", [Role.Names.EVENT_ORGANIZER])
        self.client = APIClient()

    def _user(self, username, user_type, roles=()):
        user = get_user_model().objects.create_user(username=username, password="pw12345!", user_type=user_type)
        for name in roles:
            role, _ = Role.objects.get_or_create(name=name)
            user.roles.add(role)
        return user

    def _open_with(self, opener, target):
        self.client.force_authenticate(opener)
        response = self.client.post(f"/api/chat/rooms/with/{target.username}/", {}, format="json")
        self.assertEqual(response.status_code, 200)
        return ChatRoom.objects.get(id=response.data["id"])

    def _create_room(self, actor, organizer, vendor):
        self.client.force_authenticate(actor)
        return self.client.post("/api/chat/rooms/", {"organizer": organizer.id, "vendor": vendor.id}, format="json")

    def test_an_artist_who_opens_the_chat_is_on_the_vendor_side(self):
        artist = self._user("side_artist", "artist", [Role.Names.ARTIST])

        room = self._open_with(artist, self.organizer)

        self.assertEqual((room.organizer, room.vendor), (self.organizer, artist))

    def test_a_venue_manager_who_opens_the_chat_is_on_the_vendor_side(self):
        manager = self._user("side_venue", "venue", [Role.Names.VENUE_MANAGER])

        room = self._open_with(manager, self.organizer)

        self.assertEqual(room.vendor, manager)

    def test_a_provider_role_beats_the_default_user_type(self):
        provider = self._user("side_provider", "organizer", [Role.Names.SERVICE_PROVIDER])

        room = self._open_with(provider, self.organizer)

        self.assertEqual(room.vendor, provider)

    def test_a_vendor_with_no_role_keeps_the_vendor_side(self):
        vendor = self._user("side_old_vendor", "vendor")

        room = self._open_with(vendor, self.organizer)

        self.assertEqual((room.organizer, room.vendor), (self.organizer, vendor))

    def test_both_people_opening_the_chat_reach_one_room(self):
        artist = self._user("side_both", "artist", [Role.Names.ARTIST])

        first = self._open_with(artist, self.organizer)
        second = self._open_with(self.organizer, artist)

        self.assertEqual(first.id, second.id)

    def test_an_artist_who_opened_the_chat_can_answer_a_bid(self):
        artist = self._user("side_bid_artist", "artist", [Role.Names.ARTIST])
        room = self._open_with(artist, self.organizer)

        self.client.force_authenticate(self.organizer)
        bid = self.client.post(
            f"/api/chat/rooms/{room.id}/bids/",
            {"amount": "100.00", "idempotency_key": "side-bid"},
            format="json",
        )
        self.assertEqual(bid.status_code, 201, bid.data)

        self.client.force_authenticate(artist)
        answer = self.client.patch(f"/api/chat/rooms/{room.id}/bids/{bid.data['id']}/", {"accept": True}, format="json")

        self.assertEqual(answer.status_code, 200)
        self.assertEqual(answer.data["status"], "accepted")

    def test_a_provider_role_can_create_a_room_as_the_vendor(self):
        provider = self._user("side_create", "organizer", [Role.Names.SERVICE_PROVIDER])

        self.assertEqual(self._create_room(provider, self.organizer, provider).status_code, 200)

    def test_someone_with_both_hats_can_create_a_room_as_the_vendor(self):
        both = self._user("side_two_hats", "organizer", [Role.Names.EVENT_ORGANIZER, Role.Names.SERVICE_PROVIDER])

        self.assertEqual(self._create_room(both, self.organizer, both).status_code, 200)

    def test_an_organizer_only_cannot_create_a_room_as_the_vendor(self):
        other = self._user("side_other_org", "organizer", [Role.Names.EVENT_ORGANIZER])

        self.assertEqual(self._create_room(other, self.organizer, other).status_code, 403)

    def test_an_organizer_with_no_role_still_cannot_create_a_room_as_the_vendor(self):
        other = self._user("side_old_org", "organizer")

        self.assertEqual(self._create_room(other, self.organizer, other).status_code, 403)
