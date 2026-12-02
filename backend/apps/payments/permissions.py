from rest_framework import permissions


class RoleHierarchy:
    SUPER_ADMIN = 'SUPER_ADMIN'
    ADMIN = 'ADMIN'  # Legacy alias for SUPER_ADMIN
    PAYMENT_ADMIN = 'PAYMENT_ADMIN'
    FINANCE_ADMIN = 'FINANCE_ADMIN'
    SUPPORT_ADMIN = 'SUPPORT_ADMIN'
    STAFF = 'STAFF'  # Legacy alias for SUPPORT_ADMIN
    VIEWER = 'VIEWER'

    ALL_ADMIN_ROLES = {SUPER_ADMIN, ADMIN, PAYMENT_ADMIN, FINANCE_ADMIN, SUPPORT_ADMIN, STAFF, VIEWER}
    FULL_ACCESS_ROLES = {SUPER_ADMIN, ADMIN}
    PAYMENT_MGMT_ROLES = {SUPER_ADMIN, ADMIN, PAYMENT_ADMIN}
    FINANCE_MGMT_ROLES = {SUPER_ADMIN, ADMIN, FINANCE_ADMIN}
    RECONCILIATION_ROLES = {SUPER_ADMIN, ADMIN, PAYMENT_ADMIN, FINANCE_ADMIN}
    REFUND_ROLES = {SUPER_ADMIN, ADMIN, FINANCE_ADMIN}
    CONFIG_ROLES = {SUPER_ADMIN, ADMIN}


def get_user_role(user):
    if not user or not user.is_authenticated:
        return None
    if getattr(user, 'is_superuser', False):
        return RoleHierarchy.SUPER_ADMIN
    role = getattr(user, 'role', '')
    if role == RoleHierarchy.ADMIN:
        return RoleHierarchy.SUPER_ADMIN
    if role == RoleHierarchy.STAFF:
        return RoleHierarchy.SUPPORT_ADMIN
    return role


class IsAdminViewerOrHigher(permissions.BasePermission):
    """
    Allows read-only or authorized access to anyone with an administrative role.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser:
            return True
        role = getattr(request.user, 'role', '')
        return role in RoleHierarchy.ALL_ADMIN_ROLES or request.user.is_staff


class IsPaymentAdminOrHigher(permissions.BasePermission):
    """
    Restricted to SUPER_ADMIN, ADMIN, or PAYMENT_ADMIN.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser:
            return True
        role = getattr(request.user, 'role', '')
        return role in RoleHierarchy.PAYMENT_MGMT_ROLES


class IsFinanceAdminOrHigher(permissions.BasePermission):
    """
    Restricted to SUPER_ADMIN, ADMIN, or FINANCE_ADMIN.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser:
            return True
        role = getattr(request.user, 'role', '')
        return role in RoleHierarchy.FINANCE_MGMT_ROLES


class IsSuperAdminRole(permissions.BasePermission):
    """
    Strictly restricted to SUPER_ADMIN or superusers.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser:
            return True
        role = getattr(request.user, 'role', '')
        return role in RoleHierarchy.FULL_ACCESS_ROLES


class CanPerformManualReconciliation(permissions.BasePermission):
    """
    Requires SUPER_ADMIN, ADMIN, PAYMENT_ADMIN, or FINANCE_ADMIN.
    SUPPORT_ADMIN and VIEWER are strictly forbidden.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser:
            return True
        role = getattr(request.user, 'role', '')
        return role in RoleHierarchy.RECONCILIATION_ROLES


class CanManageRefunds(permissions.BasePermission):
    """
    Requires SUPER_ADMIN, ADMIN, or FINANCE_ADMIN.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser:
            return True
        role = getattr(request.user, 'role', '')
        return role in RoleHierarchy.REFUND_ROLES


class CanManageGatewayConfig(permissions.BasePermission):
    """
    Requires SUPER_ADMIN or ADMIN.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_superuser:
            return True
        role = getattr(request.user, 'role', '')
        return role in RoleHierarchy.CONFIG_ROLES
