from rest_framework import permissions

STAFF_ROLES = {'STAFF', 'ADMIN', 'SUPER_ADMIN', 'PAYMENT_ADMIN', 'FINANCE_ADMIN', 'SUPPORT_ADMIN', 'VIEWER'}
WRITE_ADMIN_ROLES = {'STAFF', 'ADMIN', 'SUPER_ADMIN', 'PAYMENT_ADMIN', 'FINANCE_ADMIN', 'SUPPORT_ADMIN'}
SUPER_ADMIN_ROLES = {'ADMIN', 'SUPER_ADMIN'}


class IsStaffOrAdminRole(permissions.BasePermission):
    """
    Ensures access is strictly restricted to users with explicit STAFF or ADMIN/SUPER_ADMIN roles,
    without falling back to the raw is_staff boolean flag.
    """
    def has_permission(self, request, view):
        return bool(
            request.user and
            request.user.is_authenticated and
            (request.user.role in ('STAFF', 'ADMIN', 'SUPER_ADMIN') or request.user.is_superuser)
        )


class IsSupportOrHigher(permissions.BasePermission):
    """
    Requires write-capable administrative role:
    STAFF, SUPPORT_ADMIN, ADMIN, SUPER_ADMIN, PAYMENT_ADMIN, FINANCE_ADMIN.
    Explicitly excludes VIEWER and customer accounts.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser:
            return True
        return getattr(request.user, 'role', '') in WRITE_ADMIN_ROLES


class IsAdminReadOnlyOrWriteRole(permissions.BasePermission):
    """
    Allows read-only access (GET, HEAD, OPTIONS) to any administrative role including VIEWER.
    Write methods (POST, PUT, PATCH, DELETE) require a write-capable admin role.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser:
            return True
        role = getattr(request.user, 'role', '')
        if role not in STAFF_ROLES:
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        return role in WRITE_ADMIN_ROLES
