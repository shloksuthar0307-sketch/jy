import logging
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError
from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status

logger = logging.getLogger('security')

def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)

    if response is not None:
        return response

    if isinstance(exc, DjangoValidationError):
        if hasattr(exc, 'message_dict'):
            return Response({'error': exc.message_dict}, status=status.HTTP_400_BAD_REQUEST)
        if hasattr(exc, 'messages'):
            return Response({'error': exc.messages[0]}, status=status.HTTP_400_BAD_REQUEST)
        return Response({'error': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    if isinstance(exc, ValueError):
        logger.warning("ValueError encountered: %s", str(exc))
        return Response({'error': 'Invalid request parameters.'}, status=status.HTTP_400_BAD_REQUEST)

    if isinstance(exc, IntegrityError):
        logger.warning("Database IntegrityError: %s", str(exc))
        return Response({'error': 'A database integrity conflict occurred.'}, status=status.HTTP_409_CONFLICT)

    logger.error("Unhandled server exception: %s", str(exc), exc_info=True)
    return Response({'error': 'An internal server error occurred.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
