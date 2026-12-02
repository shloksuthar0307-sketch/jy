#!/usr/bin/env bash
# Automated PostgreSQL backup script with timestamping and SHA-256 integrity verification
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/backups/postgres}"
POSTGRES_CONTAINER="${POSTGRES_CONTAINER:-jyoti_postgres}"
POSTGRES_USER="${POSTGRES_USER:-jyotiuser}"
POSTGRES_DB="${POSTGRES_DB:-jyotidb}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/jyotidb_${TIMESTAMP}.sql.gz"
CHECKSUM_FILE="${BACKUP_FILE}.sha256"

mkdir -p "${BACKUP_DIR}"

echo "[$(date -u +'%Y-%m-%dT%H:%M:%SZ')] Starting PostgreSQL backup for database '${POSTGRES_DB}'..."

# Dump and compress database
docker exec "${POSTGRES_CONTAINER}" pg_dump -U "${POSTGRES_USER}" "${POSTGRES_DB}" | gzip -9 > "${BACKUP_FILE}"

# Generate SHA-256 checksum for tamper evidence
sha256sum "${BACKUP_FILE}" > "${CHECKSUM_FILE}"
chmod 600 "${BACKUP_FILE}" "${CHECKSUM_FILE}"

echo "[$(date -u +'%Y-%m-%dT%H:%M:%SZ')] Backup completed successfully: ${BACKUP_FILE}"
echo "[$(date -u +'%Y-%m-%dT%H:%M:%SZ')] SHA-256 Checksum: $(cat "${CHECKSUM_FILE}")"

# Prune backups older than RETENTION_DAYS
echo "[$(date -u +'%Y-%m-%dT%H:%M:%SZ')] Pruning backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -type f -name "jyotidb_*.sql.gz*" -mtime +"${RETENTION_DAYS}" -delete

echo "[$(date -u +'%Y-%m-%dT%H:%M:%SZ')] Backup and maintenance finished successfully."
