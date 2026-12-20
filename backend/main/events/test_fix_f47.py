from datetime import date
from django.test import TestCase
from rest_framework.test import APIClient
from events.models import Event, EventDraft
from events.publishable import publishable_steps
from users.models import CustomUser


class LocalPublishDayTests(TestCase):
    def test_publish_uses_local_calendar_days(self):
        user = CustomUser.objects.create_user(username="local_day")
        client = APIClient()
        client.force_authenticate(user)
        draft = EventDraft.objects.create(organizer=user, data={"steps": publishable_steps(
            start_date="2030-01-01T22:30:00Z", end_date="2030-01-02T22:30:00Z",
        )})
        response = client.post(f"/api/events/event-drafts/{draft.pk}/publish/")
        self.assertEqual(response.status_code, 200)
        event = Event.objects.get(pk=response.data["published_event_id"])
        self.assertEqual(event.end_date, date(2030, 1, 3))
        self.assertEqual(event.date, date(2030, 1, 2))
        self.assertEqual(event.start_date.isoformat(), "2030-01-01T22:30:00+00:00")
