#!/usr/bin/env bash
# Builds a new release beside the running one, applies migrations using MIGRATION_DATABASE_URL,
# and switches to it only if migrations, build, and health checks all succeed.
set -euo pipefail

SRC="$(cd "$(dirname "$0")/.." && pwd)"
ROOT=/var/www/hyphen-web
ENV_FILE=/etc/hyphen-web.env
RELEASE="$ROOT/releases/$(date +%Y%m%d-%H%M%S)"
PREVIOUS="$(readlink -f "$ROOT/current" 2>/dev/null || true)"

[ -r "$ENV_FILE" ] || { echo "Missing $ENV_FILE"; exit 1; }
set -a; . "$ENV_FILE"; set +a
[ "${SITE_ENV:-}" = production ] || { echo "SITE_ENV must be production in $ENV_FILE"; exit 1; }
[ -n "${MIGRATION_DATABASE_URL:-}" ] || { echo "MIGRATION_DATABASE_URL is required for pre-switch migrations"; exit 1; }

# A release that never went live is removed, so rollback cannot pick it.
trap '[ "$(readlink -f "$ROOT/current" 2>/dev/null)" = "$RELEASE" ] || rm -rf "$RELEASE"' EXIT

mkdir -p "$RELEASE"
tar -C "$SRC" --exclude=node_modules --exclude=.next --exclude='.env' --exclude='.env.local' -cf - . | tar -C "$RELEASE" -xf -
chown -R hyphen:hyphen "$RELEASE"

cd "$RELEASE"
runuser -u hyphen -- env HOME=/home/hyphen npm ci --include=dev
runuser -u hyphen -- env HOME=/home/hyphen env DATABASE_URL="$MIGRATION_DATABASE_URL" npx prisma migrate status
runuser -u hyphen -- env HOME=/home/hyphen env DATABASE_URL="$MIGRATION_DATABASE_URL" npx prisma migrate deploy
runuser -u hyphen -- env HOME=/home/hyphen npm run build

ln -sfn "$RELEASE" "$ROOT/current"
systemctl restart hyphen-web

for _ in $(seq 30); do
  if curl -fsS -o /dev/null http://127.0.0.1:3000/ && curl -fsS -o /dev/null http://127.0.0.1:3000/contact && curl -fsS http://127.0.0.1:3000/api/health | grep -q '"ok":true'; then
    echo "Live: $RELEASE"
    ls -1d "$ROOT"/releases/* | sort -r | tail -n +6 | xargs -r rm -rf
    exit 0
  fi
  sleep 1
done

echo "Health check failed."
if [ -n "$PREVIOUS" ] && [ -d "$PREVIOUS" ]; then
  ln -sfn "$PREVIOUS" "$ROOT/current"; systemctl restart hyphen-web; echo "Rolled back to $PREVIOUS"
else
  rm -f "$ROOT/current"; systemctl stop hyphen-web
fi
exit 1
