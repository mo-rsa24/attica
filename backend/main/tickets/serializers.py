from django.db.models import Sum
from rest_framework import serializers

from events.models import Event

from .models import Ticket


class TicketSerializer(serializers.ModelSerializer):
    event_name = serializers.CharField(source='event.name', read_only=True)
    event_date = serializers.DateField(source='event.date', read_only=True)
    event_start = serializers.DateTimeField(source='event.start_date', read_only=True)
    event_venue = serializers.SerializerMethodField()

    class Meta:
        model = Ticket
        fields = [
            'id', 'event', 'event_name', 'event_date', 'event_start', 'event_venue',
            'buyer', 'quantity', 'payment_status', 'created_at',
        ]
        read_only_fields = ['buyer', 'payment_status']
        extra_kwargs = {'quantity': {'min_value': 1}}

    def get_event_venue(self, obj):
        return obj.event.venue or (obj.event.location.name if obj.event.location_id else None)

    def validate(self, attrs):
        ticket = self.instance
        event = attrs.get('event', ticket.event if ticket else None)
        quantity = attrs.get('quantity', ticket.quantity if ticket else 1)
        event_changed = ticket is None or event.pk != ticket.event_id
        quantity_changed = ticket is None or quantity != ticket.quantity

        if ticket and ticket.payment_status == 'paid' and (event_changed or quantity_changed):
            raise serializers.ValidationError('A paid ticket cannot change its event or quantity.')
        if event_changed and (event.status != 'published' or event.is_draft):
            raise serializers.ValidationError({'event': 'Tickets can only be reserved for a published event.'})
        if event_changed and event.access_type == 'private':
            raise serializers.ValidationError({'event': 'This event is by invitation.'})
        if event_changed or quantity_changed:
            self._enforce_buyer_limit(event, quantity)
        return attrs

    def _enforce_buyer_limit(self, event, quantity):
        ticket = self.instance
        # The row lock makes two simultaneous requests count each other's tickets.
        locked_event = Event.objects.select_for_update().get(pk=event.pk)
        buyer = ticket.buyer if ticket else self.context['request'].user
        held = (
            Ticket.objects.filter(event=locked_event, buyer=buyer)
            .exclude(pk=ticket.pk if ticket else None)
            .aggregate(total=Sum('quantity'))['total']
            or 0
        )
        if held + quantity > locked_event.max_tickets_per_buyer:
            raise serializers.ValidationError(
                {'quantity': f'The limit is {locked_event.max_tickets_per_buyer} tickets per buyer for this event.'}
            )
