import json

from django.core.management.base import BaseCommand, CommandError

from events.models import Event
from scheduling.models import Booking
from scheduling.serializers import listed_price
from tickets.models import Ticket


class Command(BaseCommand):
    help = "Print one event with its bookings and tickets as JSON. Reads only."

    def add_arguments(self, parser):
        parser.add_argument("event_id", type=int)

    def handle(self, *args, event_id, **options):
        event = Event.objects.select_related("organizer").filter(pk=event_id).first()
        if event is None:
            raise CommandError(f"No event with id {event_id}.")

        bookings = (
            Booking.objects.filter(event=event)
            .select_related("resource", "source_request")
            .order_by("resource__resource_type")
        )
        tickets = Ticket.objects.filter(event=event).select_related("buyer").order_by("id")

        def price_of(booking):
            request = booking.source_request
            price = (request.counter_rate if request else None) or listed_price(booking.resource)
            return str(price) if price else None

        self.stdout.write(json.dumps({
            "event": {
                "id": event.id,
                "name": event.name,
                "organizer": event.organizer.username if event.organizer else None,
                "status": event.status,
                "is_draft": event.is_draft,
            },
            "bookings": [
                {
                    "type": booking.resource.resource_type,
                    "provider": booking.resource.display_name,
                    "status": booking.status,
                    "guests": booking.attendee_count,
                    "price": price_of(booking),
                }
                for booking in bookings
            ],
            "tickets": [
                {
                    "buyer": ticket.buyer.username,
                    "quantity": ticket.quantity,
                    "payment_status": ticket.payment_status,
                }
                for ticket in tickets
            ],
        }))
