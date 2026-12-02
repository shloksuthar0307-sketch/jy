import re
from pathlib import Path


def test_requirements_contains_pinned_production_dependencies():
    """M6: requirements.txt must contain pinned requests, gunicorn, django-storages, boto3, argon2-cffi, django-otp, redis."""
    req_path = Path(__file__).resolve().parent.parent / "requirements.txt"
    assert req_path.exists()

    content = req_path.read_text(encoding="utf-8")
    expected_pkgs = ["requests", "gunicorn", "django-storages", "boto3", "argon2-cffi", "django-otp", "redis"]

    for pkg in expected_pkgs:
        # Pinned format e.g. pkg==1.2.3
        pattern = rf"^{pkg}==[0-9a-zA-Z\.\-_]+"
        match = re.search(pattern, content, re.MULTILINE | re.IGNORECASE)
        assert match is not None, f"Required pinned dependency '{pkg}==...' missing from requirements.txt"

    lock_path = Path(__file__).resolve().parent.parent / "requirements.lock"
    assert lock_path.exists()
    lock_content = lock_path.read_text(encoding="utf-8")
    assert "--hash=sha256:" in lock_content


def test_ci_workflow_has_pip_and_npm_audit():
    """M6: CI workflow must define pip-audit and npm audit steps."""
    ci_path = Path(__file__).resolve().parent.parent.parent / ".github" / "workflows" / "ci.yml"
    assert ci_path.exists()

    content = ci_path.read_text(encoding="utf-8")
    assert "pip-audit" in content
    assert "npm audit" in content
