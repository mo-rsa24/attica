from django.db import transaction
from rest_framework import viewsets, permissions, status
from rest_framework.response import Response
from .models import Ticket
from .serializers import TicketSerializer

class TicketViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticated]
    queryset = Ticket.objects.select_related('event', 'event__location').order_by('event__date', 'id')
    serializer_class = TicketSerializer

    def get_queryset(self):
        # Users should only see their own tickets
        return self.queryset.filter(buyer=self.request.user)

    def perform_create(self, serializer):
        serializer.save(buyer=self.request.user)

    def create(self, request, *args, **kwargs):
        with transaction.atomic():
            return super().create(request, *args, **kwargs)

    def update(self, request, *args, **kwargs):
        with transaction.atomic():
            return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if self.get_object().payment_status == 'paid':
            return Response({'detail': 'A paid ticket cannot be deleted.'}, status=status.HTTP_409_CONFLICT)
        return super().destroy(request, *args, **kwargs)
