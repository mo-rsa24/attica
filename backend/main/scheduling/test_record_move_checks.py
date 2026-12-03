from rest_framework.test import APITestCase

from users.models import CustomUser

from .models import (
    AvailabilityException,
    AvailabilityRule,
    AvailabilitySlot,
    MarketplaceResource,
    ResourcePolicy,
)


class RecordMoveChecksTests(APITestCase):
    def setUp(self):
        self.owner = CustomUser.objects.create_user(username="move_owner")
        self.other = CustomUser.objects.create_user(username="move_other")
        self.admin = CustomUser.objects.create_user(username="move_admin", is_staff=True)
        self.source = self.resource(self.owner, "Source")
        self.own_destination = self.resource(self.owner, "Own destination")
        self.other_destination = self.resource(self.other, "Other destination")
        self.client.force_authenticate(self.owner)
        window = {"start_at": "2026-12-10T09:00:00Z", "end_at": "2026-12-10T12:00:00Z"}
        self.cases = [
            (ResourcePolicy, "resource-policies", {}, {"min_notice_hours": 12}),
            (AvailabilityRule, "availability-rules", {
                "frequency": "weekly", "weekdays": [0],
                "effective_start_date": "2026-12-01",
                "local_start_time": "09:00:00", "local_end_time": "12:00:00",
            }, {"name": "Updated window"}),
            (AvailabilityException, "availability-exceptions", {
                **window, "exception_type": "blackout",
            }, {"reason": "Updated reason"}),
            (AvailabilitySlot, "availability-slots", window, {"capacity_total": 3}),
        ]

    def resource(self, owner, name):
        return MarketplaceResource.objects.create(
            owner=owner, resource_type="venue", display_name=name,
        )

    def record(self, model, endpoint, data):
        record = model.objects.create(resource=self.source, **data)
        return record, f"/api/scheduling/{endpoint}/{record.pk}/"

    def assert_move_denied(self, method):
        for model, endpoint, data, changes in self.cases:
            with self.subTest(endpoint=endpoint, method=method):
                record, url = self.record(model, endpoint, data)
                before = model.objects.values().get(pk=record.pk)
                payload = {**data, **changes, "resource": self.other_destination.pk}
                response = getattr(self.client, method)(url, payload, format="json")
                self.assertEqual(response.status_code, 403, response.data)
                self.assertEqual(model.objects.values().get(pk=record.pk), before)

    def test_patch_to_another_owner_changes_nothing(self):
        self.assert_move_denied("patch")

    def test_put_to_another_owner_changes_nothing(self):
        self.assert_move_denied("put")

    def test_patch_ordinary_field_on_own_record(self):
        for model, endpoint, data, changes in self.cases:
            with self.subTest(endpoint=endpoint):
                record, url = self.record(model, endpoint, data)
                version = getattr(record, "version", None)
                response = self.client.patch(url, changes, format="json")
                self.assertEqual(response.status_code, 200, response.data)
                record.refresh_from_db()
                self.assertEqual(record.resource_id, self.source.pk)
                for field, value in changes.items():
                    self.assertEqual(getattr(record, field), value)
                if version is not None:
                    self.assertEqual(record.version, version + 1)

    def assert_move_allowed(self, destination):
        for model, endpoint, data, _ in self.cases:
            with self.subTest(endpoint=endpoint):
                record, url = self.record(model, endpoint, data)
                version = getattr(record, "version", None)
                response = self.client.patch(url, {"resource": destination.pk}, format="json")
                self.assertEqual(response.status_code, 200, response.data)
                record.refresh_from_db()
                self.assertEqual(record.resource_id, destination.pk)
                if version is not None:
                    self.assertEqual(record.version, version + 1)

    def test_move_between_own_resources(self):
        self.assert_move_allowed(self.own_destination)

    def test_admin_can_move_between_other_owners(self):
        self.client.force_authenticate(self.admin)
        self.assert_move_allowed(self.other_destination)
