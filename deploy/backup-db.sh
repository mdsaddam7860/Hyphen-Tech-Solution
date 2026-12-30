#!/usr/bin/env bash
set -euo pipefail
DB_URL="${BACKUP_DATABASE_URL:-${DATABASE_URL:-}}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/hyphen-web}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
DUMP_FILE="${BACKUP_DIR}/hyphen_db_${STAMP}.dump"
SHA_FILE="${DUMP_FILE}.sha256"

[ -n "$DB_URL" ] || { echo "Missing BACKUP_DATABASE_URL (or DATABASE_URL)"; exit 1; }
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

pg_dump --format=custom --no-owner --no-privileges --lock-wait-timeout=30000 "$DB_URL" -f "$DUMP_FILE"
chmod 600 "$DUMP_FILE"
sha256sum "$DUMP_FILE" > "$SHA_FILE"
chmod 600 "$SHA_FILE"

if [ -n "${BACKUP_AGE_RECIPIENT:-}" ]; then
  command -v age >/dev/null 2>&1 || { echo "age is not installed"; exit 1; }
  age -r "$BACKUP_AGE_RECIPIENT" -o "${DUMP_FILE}.age" "$DUMP_FILE"
  sha256sum "${DUMP_FILE}.age" > "${DUMP_FILE}.age.sha256"
  chmod 600 "${DUMP_FILE}.age" "${DUMP_FILE}.age.sha256"
fi

ls -1t "${BACKUP_DIR}"/hyphen_db_*.dump 2>/dev/null | tail -n +15 | while read -r old; do
  rm -f "$old" "${old}.sha256" "${old}.age" "${old}.age.sha256"
done
echo "Backup created: ${DUMP_FILE}"
