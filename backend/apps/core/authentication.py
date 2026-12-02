from rest_framework_simplejwt.authentication import JWTAuthentication
from jyoti_backend.middleware import set_current_user_id


class ContextJWTAuthentication(JWTAuthentication):
    """
    Populates the request logging user_id context once JWT authentication succeeds.
    """
    def authenticate(self, request):
        result = super().authenticate(request)
        if result is not None:
            user, _ = result
            if user and getattr(user, 'is_authenticated', False):
                set_current_user_id(str(user.id))
        return result
