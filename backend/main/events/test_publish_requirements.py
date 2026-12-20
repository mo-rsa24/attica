from copy import deepcopy
from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from events.models import Event, EventDraft
from users.models import CustomUser


class PublishRequirementsTests(TestCase):
    def setUp(self):
        self.organizer = CustomUser.objects.create_user(username="requirements_organizer", password="pw12345!")
        self.client = APIClient()
        self.client.force_authenticate(self.organizer)
        day = timezone.localdate() + timedelta(days=7)
        self.day = day.isoformat()
        self.steps = {
            "step1": {
                "name": "Rooftop Concert",
                "guest_count": 120,
                "start_date": f"{self.day}T18:00",
                "end_date": self.day,
                "end_time": "22:00",
                "description": "An evening of live music.",
                "notes": "An evening of live music.",
                "region": "Gauteng",
            },
            "step4": {"location": {"address": "12 Main Road, Sandton, Gauteng", "lat": -26.1, "lon": 28.05}},
        }

    def _draft(self, steps):
        return EventDraft.objects.create(organizer=self.organizer, current_step="review", data={"steps": steps})

    def _publish(self, draft):
        return self.client.post(f"/api/events/event-drafts/{draft.id}/publish/", format="json")

    def _without(self, key):
        steps = deepcopy(self.steps)
        steps["step1"].pop(key)
        return steps

    def _with(self, **values):
        steps = deepcopy(self.steps)
        steps["step1"].update(values)
        return steps

    def _assert_refused(self, steps, field):
        draft = self._draft(steps)
        response = self._publish(draft)
        self.assertEqual(response.status_code, 400, response.data)
        self.assertIn(field, response.data)
        draft.refresh_from_db()
        self.assertEqual(draft.status, EventDraft.Status.DRAFT)
        self.assertEqual(Event.objects.count(), 0)

    def test_a_complete_draft_publishes(self):
        self.assertEqual(self._publish(self._draft(self.steps)).status_code, 200)

    def test_an_event_name_is_required(self):
        self._assert_refused(self._without("name"), "name")

    def test_a_blank_event_name_is_refused(self):
        self._assert_refused(self._with(name="   "), "name")

    def test_expected_guests_are_required(self):
        self._assert_refused(self._without("guest_count"), "guest_count")

    def test_zero_expected_guests_are_refused(self):
        self._assert_refused(self._with(guest_count=0), "guest_count")

    def test_an_end_is_required(self):
        steps = self._without("end_time")
        steps["step1"].pop("end_date")
        self._assert_refused(steps, "end_date")

    def test_an_end_before_the_start_is_refused(self):
        self._assert_refused(self._with(end_time="17:00"), "end_date")

    def test_an_end_equal_to_the_start_is_refused(self):
        self._assert_refused(self._with(end_time="18:00"), "end_date")

    def test_an_end_on_a_later_day_can_be_earlier_in_the_day(self):
        next_day = (timezone.localdate() + timedelta(days=8)).isoformat()
        draft = self._draft(self._with(end_date=next_day, end_time="02:00"))
        self.assertEqual(self._publish(draft).status_code, 200)

    def test_a_utc_end_past_local_midnight_is_after_the_start(self):
        # A browser in South Africa: 23:00 to 01:00 local is 21:00 to 23:00 UTC, with end_time still local.
        draft = self._draft(self._with(
            start_date=f"{self.day}T21:00:00.000Z",
            end_date=f"{self.day}T23:00:00.000Z",
            end_time="01:00",
        ))
        self.assertEqual(self._publish(draft).status_code, 200)

    def test_a_description_is_required(self):
        steps = self._without("description")
        steps["step1"].pop("notes")
        self._assert_refused(steps, "description")

    def test_additional_notes_do_not_count_as_a_description(self):
        self._assert_refused(self._without("description"), "description")

    def test_a_province_is_required(self):
        self._assert_refused(self._without("region"), "region")
        response = self._publish(self._draft(self._without("region")))
        self.assertEqual(str(response.data["region"][0]), "Choose a province.")

    def test_an_address_is_required(self):
        steps = deepcopy(self.steps)
        steps.pop("step4")
        self._assert_refused(steps, "address")

    def test_every_missing_value_is_named_in_one_refusal(self):
        draft = self._draft({"step1": {"start_date": f"{self.day}T18:00"}})
        response = self._publish(draft)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            list(response.data),
            ["name", "guest_count", "end_date", "description", "region", "address"],
        )

    def test_republishing_cannot_clear_the_region(self):
        draft = self._draft(self.steps)
        self.assertEqual(self._publish(draft).status_code, 200)
        draft.refresh_from_db()
        draft.data["steps"]["step1"].pop("region")
        draft.save(update_fields=["data"])

        response = self._publish(draft)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(str(response.data["region"][0]), "Choose a province.")

    def test_the_province_is_kept_on_the_event(self):
        draft = self._draft(self.steps)
        response = self._publish(draft)
        self.assertEqual(Event.objects.get(pk=response.data["published_event_id"]).region, self.steps["step1"]["region"])

    def test_region_is_required_on_every_publish(self):
        draft = self._draft(self._without("region"))
        response = self._publish(draft)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(str(response.data["region"][0]), "Choose a province.")
        draft.data["steps"]["step1"]["region"] = "Gauteng"
        draft.save(update_fields=["data"])
        self.assertEqual(self._publish(draft).status_code, 200)

    def test_republish_cannot_clear_required_values(self):
        from events.views import REQUIRED_TO_PUBLISH
        for field in ('name', 'guest_count', 'end_date', 'description', 'region', 'address'):
            with self.subTest(field=field):
                draft = self._draft(deepcopy(self.steps))
                response = self._publish(draft)
                event = Event.objects.get(pk=response.data['published_event_id'])
                draft.refresh_from_db()
                before = Event.objects.filter(pk=event.pk).values().get()
                if field == 'address':
                    draft.data['steps'].pop('step4')
                else:
                    draft.data['steps']['step1'][field] = ''
                draft.save()
                response = self._publish(draft)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(str(response.data[field][0]), REQUIRED_TO_PUBLISH[field])
                self.assertEqual(Event.objects.filter(pk=event.pk).values().get(), before)

    def test_legacy_missing_description_can_republish(self):
        draft = self._draft(deepcopy(self.steps))
        response = self._publish(draft)
        draft.refresh_from_db()
        Event.objects.filter(pk=response.data['published_event_id']).update(notes='')
        draft.data['steps']['step1']['description'] = ''
        draft.data['steps']['step1']['notes'] = ''
        draft.save()
        self.assertEqual(self._publish(draft).status_code, 200)

    def test_event_endpoint_requires_five_values(self):
        from events.views import REQUIRED_TO_PUBLISH
        for field, changes in [('name', {'name': ''}), ('guest_count', {'guest_count': None}),
                               ('end_date', {'end_date': None}),
                               ('description', {'notes': ''}), ('address', {'venue': '', 'location': None}),
                               (None, {})]:
            with self.subTest(field=field):
                response = self._publish(self._draft(deepcopy(self.steps)))
                pk = response.data['published_event_id']
                Event.objects.filter(pk=pk).update(status='draft', is_draft=True, **changes)
                response = self.client.post(f'/api/events/events/{pk}/publish/')
                self.assertEqual(response.status_code, 400 if field else 200)
                if field:
                    self.assertEqual(str(response.data[field][0]), REQUIRED_TO_PUBLISH[field])
