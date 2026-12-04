from django.shortcuts import get_object_or_404
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import viewsets, permissions, generics, status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from .models import Artist, ArtistBooking, Follow, ArtistPost
from .serializers import ArtistSerializer, ArtistBookingSerializer, PopularArtistSerializer, \
    ArtistPortfolioItemSerializer, ArtistPostSerializer


class ArtistViewSet(viewsets.ModelViewSet):
    """
    A ViewSet for viewing and creating Artist profiles and related content.
    """
    queryset = Artist.objects.select_related("user").all()
    serializer_class = ArtistSerializer

    # --- ENHANCEMENT: Added filtering capabilities ---
    filter_backends = [DjangoFilterBackend]

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [permissions.IsAuthenticated()]
        return [permissions.IsAuthenticatedOrReadOnly()]

    def check_object_permissions(self, request, obj):
        super().check_object_permissions(request, obj)
        if self.action in ['update', 'partial_update', 'destroy']:
            if not (request.user.is_staff or request.user.id in (obj.owner_id, obj.user_id)):
                self.permission_denied(request, message='Only the artist can change this profile.')

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            from .serializers import ArtistCreateSerializer
            return ArtistCreateSerializer
        return ArtistSerializer

    def _sync_user_avatar_from_artist(self, artist):
        profile_image = getattr(artist, "profile_image", None)
        user = getattr(artist, "user", None)
        if not profile_image or not user:
            return

        next_name = profile_image.name
        current_name = getattr(getattr(user, "profile_picture", None), "name", "")
        if current_name == next_name:
            return

        user.profile_picture = next_name
        user.save(update_fields=["profile_picture"])

    def perform_create(self, serializer):
        from users.models import Role
        if not self.request.user.has_role(Role.Names.ARTIST):
            raise permissions.PermissionDenied("Only artists can create artist profiles.")
        artist = serializer.save(owner=self.request.user, user=self.request.user)

        if self.request.FILES.get("profile_image"):
            self._sync_user_avatar_from_artist(artist)
        elif self.request.user.profile_picture and not artist.profile_image:
            artist.profile_image = self.request.user.profile_picture.name
            artist.save(update_fields=["profile_image"])

    def perform_update(self, serializer):
        artist = serializer.save()
        if self.request.FILES.get("profile_image"):
            self._sync_user_avatar_from_artist(artist)

    filterset_fields = ['genres', 'user', 'owner']  # Allows filtering by genre and owner/user ids

    @action(detail=True, methods=['get', 'post'], permission_classes=[permissions.IsAuthenticatedOrReadOnly])
    def portfolio(self, request, pk=None):
        artist = self.get_object()
        if request.method == 'POST':
            if artist.owner != request.user:
                return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
            serializer = ArtistPortfolioItemSerializer(data=request.data, context={'request': request})
            if serializer.is_valid():
                serializer.save(artist=artist)
                return Response(serializer.data, status=status.HTTP_201_CREATED)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        portfolio_items = artist.portfolio_items.all()
        serializer = ArtistPortfolioItemSerializer(portfolio_items, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=True, url_path='portfolio/(?P<item_pk>[0-9]+)', methods=['delete'], permission_classes=[permissions.IsAuthenticated])
    def portfolio_delete(self, request, pk=None, item_pk=None):
        artist = self.get_object()
        if artist.owner != request.user:
            return Response({'error': 'Permission denied.'}, status=status.HTTP_403_FORBIDDEN)
        try:
            item = artist.portfolio_items.get(pk=item_pk)
        except artist.portfolio_items.model.DoesNotExist:
            return Response({'error': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['get'])
    def availability(self, request, pk=None):
        artist = self.get_object()
        # In a real scenario, you might have more complex logic here
        # to check for booking clashes.
        return Response(artist.availability)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def book(self, request, pk=None):
        artist = self.get_object()
        event_id = request.data.get('event_id')

        if artist.owner_id == request.user.id or artist.user_id == request.user.id:
            return Response(
                {'error': 'Artists cannot book themselves.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if not event_id:
            return Response({'error': 'Event ID is required.'}, status=status.HTTP_400_BAD_REQUEST)

        # Check for booking conflicts
        if ArtistBooking.objects.filter(artist=artist, event_id=event_id).exists():
            return Response({'error': 'Artist is already booked for this event.'}, status=status.HTTP_409_CONFLICT)

        # Check artist's general availability
        event_date_str = request.data.get('event_date')  # e.g., '2024-12-10'
        if artist.availability.get(event_date_str) == 'unavailable':
            return Response({'error': f'Artist is not available on {event_date_str}.'}, status=status.HTTP_409_CONFLICT)

        booking_data = {'event': event_id}
        serializer = ArtistBookingSerializer(data=booking_data)

        if serializer.is_valid():
            serializer.save(artist=artist, status='pending')
            # Creative Enhancement: Trigger a notification to the artist here (e.g., via Celery)
            return Response(serializer.data, status=status.HTTP_201_CREATED)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get'])
    def reviews(self, request, pk=None):
        # Dummy data for demonstration
        reviews_data = [
            {'id': 1, 'user': 'Jane Doe', 'rating': 5, 'comment': 'Absolutely phenomenal performance!'},
            {'id': 2, 'user': 'John Smith', 'rating': 4, 'comment': 'Great energy and very professional.'},
            {'id': 3, 'user': 'A-Reece', 'rating': 4, 'comment': 'Great energy and very professional.'},
        ]
        return Response(reviews_data)

    @action(detail=True, methods=['get'])
    def events(self, request, pk=None):
        artist = self.get_object()
        bookings = (
            ArtistBooking.objects
            # This list is public, so it follows the public event rule: published only.
            .filter(artist=artist, event__status='published', event__is_draft=False)
            .select_related('event', 'event__location')
            .order_by('-event__date', '-event__created_at')
        )

        events_data = []
        for booking in bookings:
            event = booking.event
            location_name = (
                event.location.name if getattr(event, 'location', None) else event.venue or 'Location TBA'
            )
            events_data.append(
                {
                    'id': event.id,
                    'name': event.name,
                    'date': event.date,
                    'location': location_name,
                    'booking_status': booking.status,
                }
            )

        return Response(events_data)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def follow(self, request, pk=None):
        artist = self.get_object()
        user = request.user

        follow_instance, created = Follow.objects.get_or_create(user=user, artist=artist)

        if created:
            if artist.owner_id and artist.owner_id != user.id:
                from notifications.models import Notification
                Notification.objects.create(
                    recipient_id=artist.owner_id,
                    sender=user,
                    notification_type=Notification.NotificationType.NEW_FOLLOWER,
                    title=f'{user.username} is now following you',
                    message=f'{user.first_name or user.username} started following your artist profile.',
                    link_type='artist',
                    link_id=artist.id,
                )
            return Response(
                {'status': 'followed', 'follower_count': artist.followers.count()},
                status=status.HTTP_201_CREATED,
            )
        else:
            follow_instance.delete()
            return Response(
                {'status': 'unfollowed', 'follower_count': artist.followers.count()},
                status=status.HTTP_204_NO_CONTENT,
            )

class ArtistPostViewSet(viewsets.ModelViewSet):
    """
    API endpoint for artist posts.
    Accessed via /api/artists/{artist_pk}/posts/
    """
    queryset = ArtistPost.objects.all()
    serializer_class = ArtistPostSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        """
        This view should return a list of all the posts for
        the artist as determined by the artist_pk portion of the URL.
        """
        artist_pk = self.kwargs['artist_pk']
        return ArtistPost.objects.filter(artist_id=artist_pk)

    def _require_artist(self, artist):
        user = self.request.user
        if not (user.is_staff or user.id in (artist.owner_id, artist.user_id)):
            raise PermissionDenied("Only the artist can change these posts.")

    def check_object_permissions(self, request, obj):
        super().check_object_permissions(request, obj)
        if request.method not in permissions.SAFE_METHODS:
            self._require_artist(obj.artist)

    def perform_create(self, serializer):
        artist = get_object_or_404(Artist, pk=self.kwargs['artist_pk'])
        self._require_artist(artist)
        serializer.save(artist=artist)

class PopularArtistsAPIView(generics.ListAPIView):
    queryset = Artist.objects.order_by('-rating')[:10]
    serializer_class = PopularArtistSerializer
    permission_classes = [AllowAny]

class ArtistBookingViewSet(viewsets.ModelViewSet):
    queryset = ArtistBooking.objects.select_related('artist', 'event')
    serializer_class = ArtistBookingSerializer
    permission_classes = [AllowAny]

    def perform_create(self, serializer):
        serializer.save()

class GenreListView(generics.GenericAPIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, *args, **kwargs):
        # This gets all unique, non-empty genre strings from the Artist model
        genres = Artist.objects.values_list('genres', flat=True).distinct()
        # Since genres can be comma-separated, we split and flatten the list
        all_genres = sorted(list(set(g.strip() for genre_list in genres if genre_list for g in genre_list.split(','))))
        return Response(all_genres)
