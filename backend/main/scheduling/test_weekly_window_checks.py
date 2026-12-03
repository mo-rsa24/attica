from rest_framework.test import APITestCase

from users.models import CustomUser

from .models import AvailabilityRule, MarketplaceResource
from .serializers import AvailabilityRuleSerializer


class WeeklyWindowChecksTests(APITestCase):
    url = "/api/scheduling/availability-rules/"
    overlap_message = "This overlaps a window you already have on that day."
    time_message = "The window must end after it starts."

    def setUp(self):
        self.owner = CustomUser.objects.create_user(username="window_owner", password="pw12345!")
        self.resource = MarketplaceResource.objects.create(
            owner=self.owner, resource_type="venue", display_name="Window Hall",
        )
        self.client.force_authenticate(self.owner)
        self.data = {
            "resource": self.resource.pk,
            "frequency": "weekly",
            "weekdays": [0],
            "effective_start_date": "2026-12-01",
            "local_start_time": "09:00:00",
            "local_end_time": "12:00:00",
        }

    def rule(self, **changes):
        data = {**self.data, **changes}
        data["resource_id"] = data.pop("resource")
        return AvailabilityRule.objects.create(**data)

    def post(self, expected=201, message=None, **changes):
        response = self.client.post(self.url, {**self.data, **changes}, format="json")
        self.assertEqual(response.status_code, expected, response.data)
        if message:
            self.assertEqual(response.json(), {"detail": message})
        return response

    def patch(self, rule, data, expected=200, message=None):
        response = self.client.patch(f"{self.url}{rule.pk}/", data, format="json")
        self.assertEqual(response.status_code, expected, response.data)
        if message:
            self.assertEqual(response.json(), {"detail": message})
        return response

    def test_end_before_start(self):
        self.post(400, self.time_message, local_end_time="08:00:00")

    def test_end_equal_start(self):
        self.post(400, self.time_message, local_end_time="09:00:00")

    def test_overlap_on_same_day(self):
        self.rule()
        self.post(400, self.overlap_message, local_start_time="11:00:00", local_end_time="13:00:00")

    def test_touching_allowed(self):
        self.rule()
        self.post(local_start_time="12:00:00", local_end_time="13:00:00")
        self.post(local_start_time="08:00:00", local_end_time="09:00:00")

    def test_different_day_allowed(self):
        self.rule()
        self.post(weekdays=[1])

    def test_non_intersecting_date_ranges_allowed(self):
        self.rule(effective_end_date="2026-12-07")
        self.post(effective_start_date="2026-12-08")
        self.post(effective_start_date="2026-11-01", effective_end_date="2026-11-30")

    def test_daily_against_weekly_overlap(self):
        self.rule()
        self.post(400, self.overlap_message, frequency="daily", weekdays=[])

    def test_weekly_against_daily_overlap(self):
        self.rule(frequency="daily", weekdays=[])
        self.post(400, self.overlap_message, weekdays=[6])

    def test_inactive_other_ignored(self):
        self.rule(is_active=False)
        self.post()

    def test_patch_own_times_without_collision(self):
        rule = self.rule()
        self.patch(rule, {"local_start_time": "10:00:00"})
        rule.refresh_from_db()
        self.assertEqual(rule.local_start_time.hour, 10)

    def test_patch_into_collision(self):
        self.rule()
        rule = self.rule(local_start_time="13:00:00", local_end_time="15:00:00")
        self.patch(rule, {"local_start_time": "11:00:00"}, 400, self.overlap_message)

    def test_patch_deactivates_existing_overlap(self):
        self.rule()
        rule = self.rule()
        self.patch(rule, {"is_active": False})
        rule.refresh_from_db()
        self.assertFalse(rule.is_active)

    def test_non_owner_still_gets_forbidden(self):
        self.rule()
        other = CustomUser.objects.create_user(username="window_other", password="pw12345!")
        self.client.force_authenticate(other)
        self.post(403)

    def test_rename_existing_overlap(self):
        self.rule()
        rule = self.rule()
        self.patch(rule, {"name": "Renamed", "weekdays": [0], "is_active": True})

    def test_activation_checks_overlap(self):
        self.rule()
        rule = self.rule(is_active=False)
        self.patch(rule, {"is_active": True}, 400, self.overlap_message)

    def test_new_inactive_rule_allowed(self):
        self.rule()
        self.post(is_active=False)

    def test_different_timezone_allowed(self):
        self.rule()
        self.post(timezone="Africa/Johannesburg")

    def test_different_resource_allowed(self):
        self.rule()
        resource = MarketplaceResource.objects.create(
            owner=self.owner, resource_type="venue", display_name="Other Hall",
        )
        self.post(resource=resource.pk)

    def test_effective_ranges_touching_date_overlap(self):
        self.rule(effective_end_date="2026-12-07")
        self.post(400, self.overlap_message, effective_start_date="2026-12-07")

    def test_patch_uses_existing_start_time(self):
        self.patch(self.rule(), {"local_end_time": "08:00:00"}, 400, self.time_message)

    def test_overlap_checked_without_request(self):
        self.rule()
        serializer = AvailabilityRuleSerializer(data=self.data)
        self.assertFalse(serializer.is_valid())
        self.assertEqual(serializer.errors, {"detail": self.overlap_message})

    def test_old_backwards_rule_can_be_switched_off(self):
        rule = self.rule(local_end_time="08:00:00")
        self.patch(rule, {"is_active": False})
        self.patch(rule, {"is_active": True}, 400, self.time_message)

    def test_malformed_weekdays_do_not_crash(self):
        self.rule()
        self.post(weekdays=5)
