import re
from datetime import date, datetime

from django.db.models import Sum
from django.utils import timezone
from django.utils.dateparse import parse_time
from rest_framework import serializers
from locations.serializers import VenueSerializer
from locations.models import Location
from .models import Event, PromoCode, EventDraft


def _as_dict(value):
    return value if isinstance(value, dict) else {}


def _draft_schedule(payload):
    steps = _as_dict(payload.get("steps"))
    step1 = steps.get("step1")
    if not isinstance(step1, dict):
        step1 = _as_dict(payload.get("step1"))

    calendar_value = step1.get("date")
    if calendar_value in (None, ""):
        calendar_value = payload.get("date")
    start_value = step1.get("start_date")
    if start_value in (None, ""):
        start_value = payload.get("start_date")

    calendar_day = None
    if isinstance(calendar_value, str):
        try:
            calendar_day = date.fromisoformat(calendar_value)
        except ValueError:
            pass

    return calendar_day, _parse_schedule_datetime(start_value)


def _parse_schedule_datetime(value):
    # Date-only values are not instants. Reject invalid offset components too.
    if isinstance(value, str) and re.fullmatch(
        r"\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:[.,]\d+)?)?"
        r"(?:Z|[+-](?:[01]\d|2[0-3])(?::?[0-5]\d)?)?",
        value,
    ):
        try:
            return datetime.fromisoformat(value)
        except ValueError:
            pass
    return None


def _draft_summary_value(payload, key):
    step1 = _as_dict(payload.get("steps")).get("step1")
    if not isinstance(step1, dict):
        step1 = _as_dict(payload.get("step1"))
    value = step1.get(key)
    if key == "guest_count" and value in (None, ""):
        value = step1.get("capacity")
    return payload.get(key) if value in (None, "") else value


def _guest_count(value):
    # JSON booleans and fractional numbers are not guest counts.
    if type(value) is int:
        return value if value >= 0 else None
    if isinstance(value, str) and re.fullmatch(r"[0-9]+", value.strip()):
        try:
            return int(value)
        except ValueError:
            pass
    return None


def _format_scheduled_start(value):
    if value is None:
        return None
    if timezone.is_naive(value):
        value = timezone.make_aware(value)
    return value.isoformat()


def _extract_draft_name(data):
    """
    Attempt to pull a human-friendly name from the draft payload.
    Falls back to 'Untitled event' when no title-like field exists.
    """
    if not isinstance(data, dict):
        return "Untitled event"

    event_details = _as_dict(data.get("eventDetails"))
    legacy_details = _as_dict(data.get("event_details"))
    step1 = _as_dict(_as_dict(data.get("steps")).get("step1"))
    candidates = [
        data.get("name"),
        data.get("title"),
        data.get("eventName"),
        data.get("event_name"),
        event_details.get("name"),
        event_details.get("eventName"),
        legacy_details.get("name"),
        legacy_details.get("eventName"),
        step1.get("name"),
        step1.get("eventName"),
    ]

    for candidate in candidates:
        if candidate:
            return candidate

    return "Untitled event"

class PromoCodeSerializer(serializers.ModelSerializer):
    class Meta:
        model = PromoCode
        fields = [
            'id', 'event', 'code', 'discount_percentage',
            'discount_amount', 'start_date', 'end_date', 'is_active'
        ]
        read_only_fields = ['id']

class EventSerializer(serializers.ModelSerializer):
    promo_codes = PromoCodeSerializer(many=True, read_only=True)
    class Meta:
        model = Event
        fields = [
            'id',
            'user',
            'partner_user',
            'organizer',
            'name',
            'date',
            'start_date',
            'end_date',
            'start_time',
            'end_time',
            'location',
            'venue',
            'budget',
            'guest_count',
            'theme',
            'notes',
            'image_url',
            'banner_image',
            'category',   # Added field
            'created_at',
            'updated_at',
            'is_draft',
            'status',
            'published_at',

            # 1. Ticket Options
            'base_price', 'currency', 'tiered_prices', 'refund_policy',

            'max_tickets_per_buyer', 'promo_codes',

            # 2. Seating Options
            'is_seated', 'seating_chart',

            # 3. Audience & Access Controls
            'is_age_restricted', 'access_type', 'custom_questions',

            # 4. Event features / amenities
            'features',
        ]
        read_only_fields = ['id', 'user', 'created_at', 'updated_at', 'status', 'published_at']
        # is_draft follows status and changes only when an event is published.
        extra_kwargs = {'is_draft': {'read_only': True}}

    def create(self, validated_data):
        # Set the user from the request context
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)

    def _require_self(self, field, person):
        # Naming someone as organizer or partner gives them rights over the event.
        request = self.context.get('request')
        if person is None or request is None or request.user.is_staff or person == request.user:
            return person
        if self.instance is not None and getattr(self.instance, field) == person:
            return person
        raise serializers.ValidationError("You can only name yourself here.")

    def validate_organizer(self, person):
        return self._require_self('organizer', person)

    def validate_partner_user(self, person):
        return self._require_self('partner_user', person)

    def validate_base_price(self, value):
        if value < 0:
            raise serializers.ValidationError("The ticket price cannot be negative.")
        return value

    def validate_tiered_prices(self, value):
        """
        Optional: Add validation for the structure of the tiered_prices JSON.
        Ensures each tier has a name, price, and quantity.
        """
        if not isinstance(value, list):
            raise serializers.ValidationError("Tiered prices must be a list of tier objects.")
        for tier in value:
            if not all(k in tier for k in ('name', 'price', 'quantity')):
                raise serializers.ValidationError("Each tier must contain 'name', 'price', and 'quantity'.")
        return value

class EventDetailSerializer(EventSerializer):
    """
    A more detailed serializer for a single event page, including its location.
    This response is public, so it never lists tickets or who bought them.
    """
    location = VenueSerializer(read_only=True)
    your_reserved_count = serializers.SerializerMethodField()
    reserved_ticket_count = serializers.SerializerMethodField()

    class Meta(EventSerializer.Meta):
        fields = EventSerializer.Meta.fields + ['location', 'your_reserved_count', 'reserved_ticket_count']

    def _viewer(self):
        user = getattr(self.context.get('request'), 'user', None)
        return user if user is not None and user.is_authenticated else None

    def get_your_reserved_count(self, obj):
        viewer = self._viewer()
        if viewer is None:
            return 0
        return obj.tickets.filter(buyer=viewer).aggregate(total=Sum('quantity'))['total'] or 0

    def get_reserved_ticket_count(self, obj):
        viewer = self._viewer()
        if viewer is None or viewer.pk not in (obj.organizer_id, obj.user_id):
            return None
        return obj.tickets.aggregate(total=Sum('quantity'))['total'] or 0

class SimilarEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = ('id', 'name', 'banner_image', 'start_date', 'location')
        fields = ('id', 'name', 'banner_image', 'start_date', 'location')

# Lightweight serializer to expose basic location details without creating
# a circular dependency on the full location serializers (which import
# events).
class LocationSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Location
        fields = ['id', 'name', 'address', 'latitude', 'longitude', 'image_url']

class EventListSerializer(EventSerializer):
    location_detail = LocationSummarySerializer(source="location", read_only=True)
    distance_km = serializers.FloatField(read_only=True, allow_null=True, required=False)

    class Meta(EventSerializer.Meta):
        fields = EventSerializer.Meta.fields + ['location_detail', 'distance_km']

class EventDraftSerializer(serializers.ModelSerializer):
    assets = serializers.SerializerMethodField()
    organizer_id = serializers.IntegerField(source="organizer.id", read_only=True)

    class Meta:
        model = EventDraft
        fields = [
            "id",
            "organizer_id",
            "status",
            "current_step",
            "data",
            "assets",
            "created_at",
            "updated_at",
            "published_at",
        ]
        read_only_fields = ["id", "organizer_id", "status", "created_at", "updated_at", "published_at"]
        extra_kwargs = {"current_step": {"required": False}}

    def validate_data(self, value):
        if value is None:
            return {}
        if not isinstance(value, dict):
            raise serializers.ValidationError("Event data must be an object.")
        return value

    def get_assets(self, obj):
        serializer = EventDraftAssetSerializer(
            obj.assets.all(),
            many=True,
            context=self.context,
        )
        return serializer.data


class EventDraftAssetSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()
    is_image = serializers.SerializerMethodField()
    is_video = serializers.SerializerMethodField()

    class Meta:
        model = EventDraft._meta.get_field("assets").related_model
        fields = [
            "id",
            "asset_type",
            "name",
            "mime_type",
            "size",
            "file_url",
            "is_image",
            "is_video",
            "created_at",
        ]
        read_only_fields = fields

    def get_file_url(self, obj):
        if not obj.file:
            return None
        request = self.context.get("request")
        if request:
            return request.build_absolute_uri(obj.file.url)
        return obj.file.url

    def get_is_image(self, obj):
        return bool(obj.mime_type and obj.mime_type.startswith("image/"))

    def get_is_video(self, obj):
        return bool(obj.mime_type and obj.mime_type.startswith("video/"))

class MyEventSummarySerializer(serializers.Serializer):
    """
    Lightweight serializer that unifies published events and drafts for the
    organizer-facing “My Events” experience.
    """

    id = serializers.IntegerField()
    name = serializers.CharField()
    status = serializers.CharField()
    lifecycle_state = serializers.CharField()
    current_step = serializers.CharField(required=False, allow_null=True)
    published_at = serializers.DateTimeField(required=False, allow_null=True)
    created_at = serializers.DateTimeField()
    updated_at = serializers.DateTimeField()
    record_type = serializers.CharField()
    is_draft = serializers.BooleanField()
    readiness_state = serializers.CharField()
    organizer_id = serializers.IntegerField(required=False, allow_null=True)
    scheduled_date = serializers.DateField(read_only=True, allow_null=True)
    scheduled_start_at = serializers.DateTimeField(read_only=True, allow_null=True)
    published_event_id = serializers.IntegerField(read_only=True, allow_null=True)
    guest_count = serializers.IntegerField(read_only=True, allow_null=True)
    scheduled_end_at = serializers.DateTimeField(read_only=True, allow_null=True)
    reserved_ticket_count = serializers.IntegerField(read_only=True, allow_null=True)

    def _published_event_id(self, draft, payload):
        event_id = payload.get("published_event_id")
        if (
            draft.status != EventDraft.Status.PUBLISHED
            or type(event_id) is not int
            or not 0 < event_id < 2**63
        ):
            return None
        if Event.objects.filter(pk=event_id, organizer_id=draft.organizer_id, status="published").exists():
            return event_id
        return None

    def _event_end(self, event):
        # Publish stores the ISO end day and a separate wall clock, but Event
        # has no end timezone. Prefer the owning published draft's original
        # instant when the persisted fields still match. Do not apply a
        # different draft or silently replace a subsequently edited time.
        drafts = self.context.get("published_drafts_by_event", {})
        payload = drafts.get(event.pk)
        if payload is not None and event.start_date and event.end_date:
            start = _draft_schedule(payload)[1]
            end = _parse_schedule_datetime(_draft_summary_value(payload, "end_date"))
            raw_clock = _draft_summary_value(payload, "end_time")
            clock = None
            if isinstance(raw_clock, str):
                try:
                    clock = parse_time(raw_clock)
                    if clock is None:
                        clock_at = _parse_schedule_datetime(raw_clock)
                        clock = clock_at.time() if clock_at else None
                except ValueError:
                    pass
            if start and timezone.is_aware(start) and end and timezone.is_aware(end):
                if start == event.start_date and end > start and end.date() == event.end_date and clock == event.end_time:
                    return end
        if event.end_date and event.end_time:
            return datetime.combine(event.end_date, event.end_time)
        return None

    def to_representation(self, instance):
        if isinstance(instance, EventDraft):
            payload = _as_dict(instance.data)
            calendar_day, start_at = _draft_schedule(payload)
            return {
                "id": instance.id,
                "name": _extract_draft_name(payload),
                "status": instance.status,
                "lifecycle_state": "draft",
                "current_step": instance.current_step,
                "published_at": instance.published_at,
                "created_at": instance.created_at,
                "updated_at": instance.updated_at,
                "record_type": "draft",
                "is_draft": True,
                "readiness_state": "in_progress" if instance.status == EventDraft.Status.DRAFT else "ready",
                "organizer_id": instance.organizer_id,
                "scheduled_date": calendar_day.isoformat() if calendar_day else None,
                "scheduled_start_at": _format_scheduled_start(start_at),
                "published_event_id": self._published_event_id(instance, payload),
                "guest_count": _guest_count(_draft_summary_value(payload, "guest_count")),
                "scheduled_end_at": _format_scheduled_start(
                    _parse_schedule_datetime(_draft_summary_value(payload, "end_date"))
                ),
                "reserved_ticket_count": None,
            }

        if isinstance(instance, Event):
            organizer_id = instance.organizer_id or instance.user_id
            lifecycle_state = instance.status or ("published" if not instance.is_draft else "draft")
            return {
                "id": instance.id,
                "name": instance.name,
                "status": instance.status,
                "lifecycle_state": lifecycle_state,
                "current_step": None,
                "published_at": instance.published_at,
                "created_at": instance.created_at,
                "updated_at": instance.updated_at,
                "record_type": "event",
                "is_draft": instance.is_draft,
                "readiness_state": "published" if lifecycle_state == "published" else "pending",
                "organizer_id": organizer_id,
                "scheduled_date": instance.date.isoformat() if instance.date else None,
                "scheduled_start_at": _format_scheduled_start(instance.start_date),
                "published_event_id": None,
                "guest_count": _guest_count(instance.guest_count),
                "scheduled_end_at": _format_scheduled_start(self._event_end(instance)),
                # Only the published listing queryset supplies this aggregate.
                "reserved_ticket_count": (
                    getattr(instance, "summary_reserved_ticket_count", None)
                    if instance.status == "published" else None
                ),
            }

        return super().to_representation(instance)
