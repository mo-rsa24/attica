from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model

from artists.models import Artist
from locations.models import Location
from scheduling.models import MarketplaceResource, ResourcePolicy
from users.models import Role
from vendors.models import Category, Vendor

E2E_PASSWORD = "E2eOrganizerPass!23"
E2E_VENUES = (
    ("E2E Venue Hall", "5 Test Avenue, Sandton, Gauteng", 500, False),
    ("E2E Venue Annex", "7 Test Avenue, Sandton, Gauteng", 120, False),
    ("E2E Deposit Hall", "9 Test Avenue, Sandton, Gauteng", 300, True),
)
E2E_ARTIST_NAME = "E2E Artist"
E2E_CATERER_NAME = "E2E Caterer"
E2E_ACCOUNTS = (
    ("e2e-organizer", "organizer", Role.Names.EVENT_ORGANIZER),
    ("e2e-artist", "artist", Role.Names.ARTIST),
    ("e2e-service", "vendor", Role.Names.SERVICE_PROVIDER),
    ("e2e-venue", "venue", Role.Names.VENUE_MANAGER),
    ("e2e-buyer", "attendee", Role.Names.TICKET_BUYER),
)


class Command(BaseCommand):
    help = "Idempotently create one deterministic login per role for Playwright E2E tests."

    def handle(self, *args, **options):
        User = get_user_model()
        for username, user_type, role_name in E2E_ACCOUNTS:
            email = f"{username}@attica.test"
            user, created = User.objects.get_or_create(
                username=username,
                defaults={"email": email, "user_type": user_type, "is_active": True},
            )
            # Always reset password + flags so a poisoned dev DB still yields a working fixture.
            user.email = email
            user.user_type = user_type
            user.is_active = True
            user.set_password(E2E_PASSWORD)
            user.save()
            role, _ = Role.objects.get_or_create(name=role_name)
            user.roles.add(role)
            self.stdout.write(
                self.style.SUCCESS(
                    f"E2E {role_name} ready: username={username} (created={created}, id={user.pk})"
                )
            )
            if username == "e2e-artist":
                self._seed_artist(user)
            if username == "e2e-service":
                self._seed_caterer(user)
            if username == "e2e-venue":
                for venue in E2E_VENUES:
                    self._seed_venue(user, *venue)

    def _seed_artist(self, owner):
        """An artist the fixture login owns, so a test can accept from that login."""
        artist, _ = Artist.objects.get_or_create(
            name=E2E_ARTIST_NAME,
            owner=owner,
            defaults={"user": owner, "booking_fee": "8500.00"},
        )
        resource, _ = MarketplaceResource.objects.get_or_create(
            artist=artist,
            defaults={
                "owner": owner,
                "resource_type": MarketplaceResource.ResourceType.ARTIST,
                "display_name": E2E_ARTIST_NAME,
                "timezone": "Africa/Johannesburg",
                "city": "Johannesburg",
                "is_active": True,
            },
        )
        ResourcePolicy.objects.get_or_create(
            resource=resource,
            defaults={
                "booking_mode": ResourcePolicy.BookingMode.APPROVAL_REQUIRED,
                "min_notice_hours": 0,
                "max_horizon_days": 730,
                "requires_deposit": False,
            },
        )

    def _seed_caterer(self, owner):
        """A caterer the fixture login owns, so a test can accept from that login."""
        category, _ = Category.objects.get_or_create(name="Catering")
        vendor, _ = Vendor.objects.get_or_create(
            user=owner,
            defaults={
                "name": E2E_CATERER_NAME,
                "category": category,
                "price_range": "4200.00",
                "description": "A caterer used by browser tests.",
            },
        )
        resource, _ = MarketplaceResource.objects.get_or_create(
            vendor=vendor,
            defaults={
                "owner": owner,
                "resource_type": MarketplaceResource.ResourceType.VENDOR,
                "display_name": E2E_CATERER_NAME,
                "timezone": "Africa/Johannesburg",
                "city": "Johannesburg",
                "is_active": True,
            },
        )
        ResourcePolicy.objects.get_or_create(
            resource=resource,
            defaults={
                "booking_mode": ResourcePolicy.BookingMode.APPROVAL_REQUIRED,
                "min_notice_hours": 0,
                "max_horizon_days": 730,
                "requires_deposit": False,
            },
        )

    def _seed_venue(self, manager, name, address, capacity, requires_deposit):
        """A venue the fixture manager owns, so a test can accept from that login."""
        location, _ = Location.objects.get_or_create(
            name=name,
            owner=manager,
            defaults={"address": address, "capacity": capacity, "is_approved": True},
        )
        resource, _ = MarketplaceResource.objects.get_or_create(
            venue=location,
            defaults={
                "owner": manager,
                "resource_type": MarketplaceResource.ResourceType.VENUE,
                "display_name": name,
                "timezone": "Africa/Johannesburg",
                "city": "Johannesburg",
                "is_active": True,
            },
        )
        ResourcePolicy.objects.get_or_create(
            resource=resource,
            defaults={
                "booking_mode": ResourcePolicy.BookingMode.APPROVAL_REQUIRED,
                "min_notice_hours": 0,
                "max_horizon_days": 730,
                "requires_deposit": requires_deposit,
                "deposit_type": ResourcePolicy.DepositType.FIXED_AMOUNT,
                "deposit_value": "100.00" if requires_deposit else "0.00",
                "publish_requires_mock_deposit": requires_deposit,
            },
        )
