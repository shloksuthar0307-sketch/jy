from pathlib import Path

def test_deployment_manifests_exist_and_secure():
    repo_root = Path(__file__).resolve().parent.parent.parent
    deploy_dir = repo_root / "deploy"
    assert deploy_dir.exists()

    # 1. Dockerfile
    dockerfile = deploy_dir / "Dockerfile"
    assert dockerfile.exists()
    docker_text = dockerfile.read_text(encoding="utf-8")
    assert "useradd" in docker_text or "appuser" in docker_text
    assert "gunicorn" in docker_text
    assert "USER appuser" in docker_text

    # 2. docker-compose.prod.yml
    compose_file = deploy_dir / "docker-compose.prod.yml"
    assert compose_file.exists()
    compose_text = compose_file.read_text(encoding="utf-8")
    assert "postgres:" in compose_text
    assert "redis:" in compose_text
    assert "backend:" in compose_text
    assert "caddy:" in compose_text

    # 3. Caddyfile
    caddy_file = deploy_dir / "Caddyfile"
    assert caddy_file.exists()
    caddy_text = caddy_file.read_text(encoding="utf-8")
    assert "Strict-Transport-Security" in caddy_text
    assert "16MB" in caddy_text
    assert "remote_ip" in caddy_text or "ADMIN_ALLOWED_IPS" in caddy_text

    # 4. env.production.example
    env_example = deploy_dir / "env.production.example"
    assert env_example.exists()
    env_text = env_example.read_text(encoding="utf-8")
    assert "DEBUG=False" in env_text
    assert "YOUPI_MERCHANT_KEY=" in env_text
    assert "DATABASE_URL=" in env_text

    # 5. runbooks.md
    runbooks = deploy_dir / "runbooks.md"
    assert runbooks.exists()
    runbooks_text = runbooks.read_text(encoding="utf-8")
    assert "Rotating YouPI" in runbooks_text
    assert "Tampering Incident" in runbooks_text
    assert "PostgreSQL Backup" in runbooks_text

    # 6. backup-postgres.sh
    backup_sh = deploy_dir / "backup-postgres.sh"
    assert backup_sh.exists()
    backup_text = backup_sh.read_text(encoding="utf-8")
    assert "pg_dump" in backup_text
    assert "sha256sum" in backup_text

    # 7. Stage 1 production hardening checks
    assert "VITE_API_BASE_URL" in compose_text
    assert "VITE_API_URL" not in compose_text
    assert "VITE_YOUPI_CHECKOUT_HOST" in compose_text
    assert "rm -rf /var/www/frontend/*" in compose_text
    assert "REDISCLI_AUTH" in compose_text
    assert "redis-cli -a" not in compose_text

    assert "FRONTEND_URL=https://jyotiengineering.com" in env_text
    assert "QUOTE_AV_SCAN=True" in env_text

    assert "/media/*" in caddy_text
    assert "/media/quotation_attachments/*" in caddy_text
    assert "403" in caddy_text
    assert 'Referrer-Policy "same-origin"' in caddy_text

    assert "collectstatic --noinput" in docker_text
