from rest_framework import serializers

from events.models import Event
from vendors.models import Region
from .models import Location, VenueBooking, LocationImage, Feature, FloorPlan, LocationReview, WaitlistEntry, Question, \
    Wish, Quote, Amenity


class AmenitySerializer(serializers.ModelSerializer):
    class Meta:
        model = Amenity
        fields = ['id', 'name', 'icon']

class LocationImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = LocationImage
        fields = ['id', 'image_url', 'image_type']

class FeatureSerializer(serializers.ModelSerializer):
    class Meta:
        model = Feature
        fields = ['id', 'name', 'icon']

class FloorPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = FloorPlan
        fields = ['id', 'name', 'image_url']

class LocationReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = LocationReview
        fields = ['id', 'user', 'rating', 'comment', 'created_at']

class RegionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Region
        fields = ['id', 'name']

class BookableVenueListSerializer(serializers.ListSerializer):
    def to_representation(self, data):
        from django.db.models import prefetch_related_objects
        from scheduling.models import MarketplaceResource

        venues = list(data.all() if hasattr(data, 'all') else data)
        relations = [name for name in ('images', 'features', 'floor_plans', 'reviews', 'region', 'amenities')
                     if name in self.child.fields]
        if relations:
            prefetch_related_objects(venues, *relations)
        self.child.bookable_ids = set(MarketplaceResource.objects.filter(
            venue_id__in=[venue.pk for venue in venues],
            resource_type=MarketplaceResource.ResourceType.VENUE, is_active=True,
        ).values_list('venue_id', flat=True))
        return super().to_representation(venues)


class BookableVenueSerializer(serializers.ModelSerializer):
    bookable = serializers.SerializerMethodField()
    bookable_reason = serializers.SerializerMethodField()

    class Meta:
        list_serializer_class = BookableVenueListSerializer

    def get_bookable(self, obj):
        if not hasattr(self, 'bookable_ids'):
            from scheduling.models import MarketplaceResource
            self.bookable_ids = set(MarketplaceResource.objects.filter(
                venue_id=obj.pk, resource_type=MarketplaceResource.ResourceType.VENUE,
                is_active=True,
            ).values_list('venue_id', flat=True))
        return obj.pk in self.bookable_ids

    def get_bookable_reason(self, obj):
        return '' if self.get_bookable(obj) else 'Not on Attica yet'


class LocationMapSerializer(BookableVenueSerializer):
    """
    Serializer for providing lightweight location data for the interactive map.
    """
    class Meta(BookableVenueSerializer.Meta):
        model = Location
        fields = ['bookable', 'bookable_reason', 'id', 'name', 'latitude', 'longitude']


class VenueSerializer(BookableVenueSerializer):
    owner = serializers.PrimaryKeyRelatedField(read_only=True)
    images = LocationImageSerializer(many=True, read_only=True)
    features = FeatureSerializer(many=True, read_only=True)
    floor_plans = FloorPlanSerializer(many=True, read_only=True)
    reviews = LocationReviewSerializer(many=True, read_only=True)
    region = RegionSerializer(read_only=True)
    amenities = AmenitySerializer(many=True, read_only=True)

    class Meta(BookableVenueSerializer.Meta):
        model = Location
        fields = ['bookable', 'bookable_reason',
            'id', 'owner', 'name', 'address', 'capacity', 'is_approved',
            'venue_count', 'image', 'image_url', 'created_at',
            'updated_at', 'rating', 'listed_date', 'price',
            'images', 'features', 'floor_plans', 'reviews',
            'region','amenities', 'is_featured', 'has_variable_pricing',
            'parking_info', 'is_wheelchair_accessible',
                                                    'budget_estimate_min', 'budget_estimate_max', 'amenities',
            'organizer_notes', 'preferred_dates', 'is_indoor', 'is_outdoor'
        ]

class LocationCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating/updating venue listings."""
    amenities = serializers.PrimaryKeyRelatedField(
        many=True, queryset=Amenity.objects.all(), required=False
    )

    class Meta:
        model = Location
        fields = [
            "id", "name", "address", "capacity", "price", "image",
            "parking_info", "is_wheelchair_accessible",
            "is_indoor", "is_outdoor", "amenities",
            "latitude", "longitude",
        ]
        read_only_fields = ["id"]

    def validate(self, attrs):
        attrs = super().validate(attrs)
        for field in ("price", "latitude", "longitude"):
            value = attrs.get(field)
            if value is not None and hasattr(value, "is_finite") and not value.is_finite():
                raise serializers.ValidationError({field: "Must be a finite numeric value."})
        return attrs


class PopularVenueSerializer(BookableVenueSerializer):
    class Meta(BookableVenueSerializer.Meta):
        model = Location
        fields = ('bookable', 'bookable_reason', 'id', 'name', 'image', 'venue_count')


class LocationSerializer(BookableVenueSerializer):
    images = LocationImageSerializer(many=True, read_only=True)
    features = FeatureSerializer(many=True, read_only=True)
    floor_plans = FloorPlanSerializer(many=True, read_only=True)
    reviews = LocationReviewSerializer(many=True, read_only=True)

    class Meta(BookableVenueSerializer.Meta):
        model = Location
        fields = ['bookable', 'bookable_reason', 'id', 'name', 'address', 'capacity', 'image_url', 'rating', 'listed_date', 'price', 'images', 'features', 'floor_plans', 'reviews', 'latitude', 'longitude']

class VenueBookingSerializer(serializers.ModelSerializer):
    venue = VenueSerializer(read_only=True)

    class Meta:
        model = VenueBooking
        fields = '__all__'
        read_only_fields = ['user']

    def _caller(self):
        return self.context['request'].user

    def validate_event(self, event):
        if self.instance is not None and event.pk != self.instance.event_id:
            raise serializers.ValidationError("A booking cannot move to another event.")
        if self.instance is None and self._caller().pk not in (event.user_id, event.organizer_id):
            raise serializers.ValidationError("You can only book for your own event.")
        return event

    def validate_location(self, location):
        if self.instance is not None and location != self.instance.location:
            raise serializers.ValidationError("A booking cannot move to another venue.")
        return location

    def validate(self, attrs):
        current = self.instance.status if self.instance else 'pending'
        if attrs.get('status', current) != current:
            # On create the venue is the one being booked.
            venue = self.instance.location if self.instance else (
                self.context.get('location') or attrs.get('location'))
            caller = self._caller()
            runs_venue = venue is not None and caller.pk in (venue.owner_id, venue.agent_id)
            if not (caller.is_staff or runs_venue):
                raise serializers.ValidationError({'status': 'Only the venue can change the status.'})
        return attrs

class WaitlistEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = WaitlistEntry
        fields = '__all__'

class QuestionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Question
        fields = '__all__'

class QuoteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Quote
        fields = '__all__'

class WishSerializer(serializers.ModelSerializer):
    class Meta:
        model = Wish
        fields = '__all__'
