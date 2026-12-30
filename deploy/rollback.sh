#!/usr/bin/env bash
# Switches back to the release before the current one:  sudo deploy/rollback.sh
set -euo pipefail
ROOT=/var/www/hyphen-web
CURRENT="$(readlink -f "$ROOT/current")"
PREVIOUS="$(ls -1d "$ROOT"/releases/* | sort | awk -v c="$CURRENT" '$0==c{print p; exit} {p=$0}')"
[ -n "$PREVIOUS" ] || { echo "No earlier release to roll back to."; exit 1; }
ln -sfn "$PREVIOUS" "$ROOT/current"
systemctl restart hyphen-web
echo "Now serving $PREVIOUS"
