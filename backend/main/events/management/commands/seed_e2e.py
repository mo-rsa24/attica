from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model

from users.models import Role

E2E_PASSWORD = "E2eOrganizerPass!23"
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
