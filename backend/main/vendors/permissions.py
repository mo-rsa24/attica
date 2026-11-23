from rest_framework.permissions import SAFE_METHODS, BasePermission

from scheduling.permissions import is_admin

from .models import Booking, BookingRequest, Service, Vendor, VendorPost


def owner_ids(record):
    """Return the ids of the accounts allowed to change this vendor record."""
    if isinstance(record, Vendor):
        return {record.user_id}
    if isinstance(record, (Service, VendorPost)):
        return {record.vendor.user_id}
    if isinstance(record, (Booking, BookingRequest)):
        return {record.user_id, record.service.vendor.user_id}
    return set()


class OwnerCanChange(BasePermission):
    """Reads follow the view's other permissions. Changes need the record's owner or an admin."""

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        return is_admin(request.user) or request.user.id in owner_ids(obj)
