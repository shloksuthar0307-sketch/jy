from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.db import connection
from .models import ContactEnquiry
from .serializers import ContactEnquirySerializer
from apps.core.throttling import ContactThrottle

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

    def get(self, request):
        db_ok = True
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except Exception:
            db_ok = False

        data = {
            'status': 'healthy' if db_ok else 'degraded',
            'service': 'Jyoti Engineering E-Commerce API',
            'timestamp': timezone.now().isoformat(),
        }

        # Keep detailed database and version information only for authenticated staff
        if request.user and request.user.is_authenticated and request.user.is_staff:
            data['database'] = 'connected' if db_ok else 'unreachable'
            data['version'] = '1.0.0'

        return Response(data)
