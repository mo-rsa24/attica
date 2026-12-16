"""Signed-in picker APIs: GET /api/scheduling/directory/ and directory/<id>/.

The list requires resource_type, filters and sorts before pagination, and returns
count, cities, results and off_platform. Detail adds at most nine gallery photos.
Both endpoints project public fields independently of the legacy searches.
"""

from collections import defaultdict
from zoneinfo import ZoneInfo

from django.db.models import Avg, Count, Q
from django.shortcuts import get_object_or_404
from rest_framework import permissions, serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from artists.serializers import _to_media_url
from locations.models import Location

from .models import AvailabilityException, AvailabilityRule, AvailabilitySlot, Booking, BookingRequest, MarketplaceResource
from .serializers import MarketplaceResourceSerializer, listed_price
from .services import (
    BOOKING_CAPACITY_UNITS, _active_checkout_hold_q, _assert_slot_capacity,
    _iter_rule_dates, _overlap_q, _request_overlap_q, _rule_slot_to_utc,
    ConflictError, release_lapsed_holds_before_read,
)


def covers_window(windows, start, end):
    cursor = start
    for left, right in sorted(windows):
        if left > cursor:
            break
        cursor = max(cursor, right)
        if cursor >= end:
            return True
    return False


def directory_availability(resources, start, end):
    if start is None:
        return {resource.id: None for resource in resources}
    release_lapsed_holds_before_read()
    ids = [resource.id for resource in resources]
    slots = defaultdict(list)
    for slot in AvailabilitySlot.objects.filter(resource_id__in=ids).filter(_overlap_q(start, end)):
        slots[slot.resource_id].append(slot)
    booked = set(Booking.objects.filter(
        resource_id__in=ids, status__in=Booking.ACTIVE_STATES,
    ).filter(_overlap_q(start, end)).values_list("resource_id", flat=True))
    booked.update(BookingRequest.objects.filter(resource_id__in=ids).filter(
        _active_checkout_hold_q(), _request_overlap_q(start, end),
    ).values_list("resource_id", flat=True))
    fallback_ids = [pk for pk in ids if pk not in slots and pk not in booked]
    rules = defaultdict(list)
    for rule in AvailabilityRule.objects.filter(resource_id__in=fallback_ids, is_active=True):
        rules[rule.resource_id].append(rule)
    blocked = set(AvailabilityException.objects.filter(
        resource_id__in=fallback_ids,
        exception_type=AvailabilityException.ExceptionType.BLACKOUT,
    ).filter(_overlap_q(start, end)).values_list("resource_id", flat=True))
    result = {}
    for pk in ids:
        bookable = [slot for slot in slots[pk] if slot.is_bookable]
        try:
            _assert_slot_capacity(bookable)
        except ConflictError:
            booked.add(pk)
        if pk in booked:
            result[pk] = "booked"
            continue
        windows = [(slot.start_at, slot.end_at) for slot in bookable]
        if not slots[pk] and pk not in blocked:
            for rule in rules[pk]:
                if rule.capacity < BOOKING_CAPACITY_UNITS:
                    continue
                tz = ZoneInfo(rule.timezone or "UTC")
                for day in _iter_rule_dates(rule, start.astimezone(tz).date(), end.astimezone(tz).date()):
                    window = _rule_slot_to_utc(rule, day)
                    if window:
                        windows.append(window)
        result[pk] = "free" if covers_window(windows, start, end) else "not_listed"
    return result


class DirectoryQuerySerializer(serializers.Serializer):
    resource_type = serializers.ChoiceField(choices=MarketplaceResource.ResourceType.values)
    q = serializers.CharField(required=False, default="", allow_blank=True)
    city = serializers.CharField(required=False, default="", allow_blank=True)
    start_at = serializers.DateTimeField(required=False)
    end_at = serializers.DateTimeField(required=False)
    free = serializers.BooleanField(default=False)
    guests = serializers.IntegerField(required=False, min_value=1)
    max_price = serializers.DecimalField(required=False, max_digits=10, decimal_places=2, min_value=0)
    sort = serializers.ChoiceField(choices=["match", "price_low", "price_high", "rating"], default="match")
    limit = serializers.IntegerField(default=20, min_value=1, max_value=50)
    offset = serializers.IntegerField(default=0, min_value=0)

    def validate(self, attrs):
        start, end = attrs.get("start_at"), attrs.get("end_at")
        if bool(start) != bool(end):
            raise serializers.ValidationError("Supply both start_at and end_at.")
        if start and end <= start:
            raise serializers.ValidationError("end_at must be after start_at.")
        if attrs["free"] and not start:
            raise serializers.ValidationError("free=true requires an event window.")
        return attrs


def directory_resources():
    return MarketplaceResource.objects.filter(is_active=True).select_related(
        "owner", "artist__user", "vendor__user", "venue", "policy",
    ).annotate(directory_rating=Avg("reviews__rating"), directory_review_count=Count("reviews"))


def directory_result(resource, request, availability=None):
    """Explicit public fields only; never serialize a provider profile wholesale."""
    venue = resource.venue if resource.resource_type == "venue" else None
    person = {"artist": resource.artist, "vendor": resource.vendor}.get(resource.resource_type)
    user = resource.owner if resource.resource_type == "venue" else getattr(person, "user", None)
    serializer = MarketplaceResourceSerializer(context={"request": request})
    price = listed_price(resource)
    return {
        "resource_id": resource.id,
        "resource_type": resource.resource_type,
        "venue_id": resource.venue_id,
        "name": resource.display_name,
        "handle": user.username if user else "",
        "city": resource.city,
        "photo_url": (venue.image_url or _to_media_url(venue.image, request)) if venue else serializer.get_photo_url(resource),
        "price": str(price) if price is not None else None,
        "rating": round(resource.directory_rating, 1) if resource.directory_rating is not None else None,
        "review_count": resource.directory_review_count,
        "capacity": venue.capacity if venue else None,
        "about": getattr(person, "bio", "") if resource.resource_type == "artist" else getattr(person, "description", ""),
        "address": venue.address if venue else "",
        "requires_deposit": serializer.get_requires_deposit(resource),
        "availability": availability,
        "free": availability == "free" if availability is not None else None,
    }


def directory_photos(resource, request):
    if resource.resource_type == "venue" and resource.venue_id:
        return list(resource.venue.images.exclude(image_url="").order_by("id").values_list("image_url", flat=True)[:9])
    if resource.resource_type == "artist" and resource.artist_id:
        images = resource.artist.portfolio_items
    elif resource.resource_type == "vendor" and resource.vendor_id:
        images = resource.vendor.posts
    else:
        return []
    return [_to_media_url(item.image, request) for item in images.exclude(image="").exclude(image__isnull=True).order_by("id")[:9]]


class DirectoryAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, resource_id=None):
        query = request.query_params.copy()
        resource = None
        if resource_id is not None:
            resource = get_object_or_404(directory_resources(), pk=resource_id)
            query["resource_type"] = resource.resource_type
        serializer = DirectoryQuerySerializer(data=query)
        serializer.is_valid(raise_exception=True)
        params = serializer.validated_data
        if resource is not None:
            availability = directory_availability([resource], params.get("start_at"), params.get("end_at"))
            result = directory_result(resource, request, availability[resource.id])
            result["photos"] = directory_photos(resource, request)
            return Response(result)

        resources = directory_resources().filter(resource_type=params["resource_type"])
        cities = list(resources.exclude(city="").order_by("city").values_list("city", flat=True).distinct())
        q = params["q"]
        if q:
            handle_path = {"artist": "artist__user__username", "vendor": "vendor__user__username", "venue": "owner__username"}[params["resource_type"]]
            resources = resources.filter(Q(display_name__icontains=q) | Q(city__icontains=q) | Q(**{handle_path + "__icontains": q.removeprefix("@")}))
        if params["city"]:
            resources = resources.filter(city__iexact=params["city"])
        if params["resource_type"] == "venue" and "guests" in params:
            resources = resources.filter(venue__capacity__gte=params["guests"])
        matches = []
        for resource in resources:
            price = listed_price(resource)
            if "max_price" in params and (price is None or price > params["max_price"]):
                continue
            matches.append(resource)

        availability = directory_availability(matches, params.get("start_at"), params.get("end_at"))
        if params["free"]:
            matches = [resource for resource in matches if availability[resource.id] == "free"]

        def sort_key(resource):
            name = resource.display_name.casefold()
            price = listed_price(resource)
            if params["sort"] in ("price_low", "price_high"):
                value = price if price is not None else 0
                return (price is None, -value if params["sort"] == "price_high" else value, name, resource.id)
            if params["sort"] == "rating":
                return (resource.directory_rating is None, -(resource.directory_rating or 0), name, resource.id)
            return (not name.startswith(q.casefold()), name, resource.id)

        matches.sort(key=sort_key)
        off_platform = []
        if params["resource_type"] == "venue":
            locations = Location.objects.filter(is_approved=True).exclude(marketplace_resource__is_active=True)
            if q:
                locations = locations.filter(Q(name__icontains=q) | Q(address__icontains=q))
            off_platform = [{"venue_id": venue.id, "name": venue.name, "address": venue.address} for venue in locations.order_by("name", "id")[:5]]
        page = matches[params["offset"]:params["offset"] + params["limit"]]
        return Response({"count": len(matches), "cities": cities, "results": [directory_result(resource, request, availability[resource.id]) for resource in page], "off_platform": off_platform})
