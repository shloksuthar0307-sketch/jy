import logging
from django.conf import settings
from django.core.cache import cache
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.db import connection
from .models import ContactEnquiry
from .serializers import ContactEnquirySerializer
from apps.core.throttling import ContactThrottle

logger = logging.getLogger(__name__)

class ContactEnquiryCreateView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ContactThrottle]

    def post(self, request):
        serializer = ContactEnquirySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # Honeypot spam check
        if serializer.validated_data.get('website'):
            return Response({
                'message': 'Thank you for contacting Jyoti Engineering. Our customer representative will get in touch shortly.',
                'id': 'suppressed'
            }, status=status.HTTP_201_CREATED)

        validated_data = {k: v for k, v in serializer.validated_data.items() if k != 'website'}
        enquiry = ContactEnquiry.objects.create(**validated_data)

        return Response({
            'message': 'Thank you for contacting Jyoti Engineering. Our customer representative will get in touch shortly.',
            'id': str(enquiry.id)
        }, status=status.HTTP_201_CREATED)

class HealthCheckView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = []

    def get(self, request):
        db_ok = True
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except Exception as exc:
            logger.warning("HealthCheck database probe failed: %s", exc)
            db_ok = False

        redis_configured = bool(getattr(settings, 'REDIS_URL', '').strip())
        cache_ok = True
        try:
            cache.set('healthcheck_ping', '1', timeout=5)
            if cache.get('healthcheck_ping') != '1':
                cache_ok = False
        except Exception as exc:
            logger.warning("HealthCheck cache probe failed: %s", exc)
            cache_ok = False

        is_healthy = db_ok and (cache_ok if redis_configured else True)

        data = {
            'status': 'healthy' if is_healthy else 'degraded',
            'service': 'Jyoti Engineering E-Commerce API',
            'timestamp': timezone.now().isoformat(),
        }

        # Keep detailed database and version information only for authenticated staff
        if request.user and request.user.is_authenticated and request.user.is_staff:
            data['database'] = 'connected' if db_ok else 'unreachable'
            data['cache'] = 'connected' if cache_ok else 'unreachable'
            data['version'] = '1.0.0'

        http_status = status.HTTP_200_OK if is_healthy else status.HTTP_503_SERVICE_UNAVAILABLE
        return Response(data, status=http_status)
