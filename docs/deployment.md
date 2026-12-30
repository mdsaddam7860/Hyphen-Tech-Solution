# Deployment and rollback (VPS)

Written for Ubuntu 24.04 with nginx and systemd.

## Pre-Switch Migrations & Roles
- Run `deploy/db-roles.sql` and `deploy/harden-roles.sql` before serving live traffic.
- `deploy/deploy.sh` runs `prisma migrate status` and `prisma migrate deploy` using `MIGRATION_DATABASE_URL` before updating `current` or restarting `hyphen-web`.
- PostgreSQL enum additions (`TWENTY_CRM_SYNC`) are forward-only; rolling back the app release does not drop the enum value. Recover any legacy rows via `npm run recover:twenty-outbox -- --dry-run` before re-enabling workers.

## Outbox Scheduler (systemd timer)
Install and enable the scheduled outbox worker:
```bash
sudo cp deploy/hyphen-web-outbox.service deploy/hyphen-web-outbox.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now hyphen-web-outbox.timer
systemctl status hyphen-web-outbox.timer
systemctl list-timers hyphen-web-outbox.timer
sudo systemctl start hyphen-web-outbox.service
sudo journalctl -u hyphen-web-outbox.service -n 100 --no-pager
sudo systemctl restart hyphen-web-outbox.timer
sudo systemctl disable --now hyphen-web-outbox.timer
```
