# Migration, Backup, Restore & Rollback Runbook

## 1. File-Based Fallback (Zero-Risk Default)
`CONTENT_SOURCE=file` remains the default in `.env.example` and `deploy/hyphen-web.env.example`.
- All static TypeScript content modules under `src/content/*` stay intact.
- Even if PostgreSQL is stopped, `CONTENT_SOURCE=file` serves the full public website (`25` sitemap URLs, `26` live production pages) with zero database calls.

## 2. Database Role Separation
| Role | Purpose | Privileges |
|---|---|---|
| `hyphen_migrator` | Runs `prisma migrate deploy` & rollback SQL | Schema owner, DDL rights |
| `hyphen_app` | Next.js runtime (`DATABASE_URL`) | `SELECT/INSERT/UPDATE/DELETE` on operational tables; `UPDATE/DELETE/TRUNCATE` revoked on `"AuditLog"` & `"ApprovalHistory"`; `DELETE/TRUNCATE` revoked on `"User"`; no access to `_prisma_migrations` |
| `hyphen_backup` | Runs `deploy/backup-db.sh` | Read-only `SELECT` across schema `public` |

Always execute `deploy/harden-roles.sql` immediately after `prisma migrate deploy`.

## 3. Explicit Migration Transaction Boundaries
- `202612290001_phase2_init/migration.sql`: wrapped in `BEGIN; SET LOCAL lock_timeout='10s'; SET LOCAL statement_timeout='60s'; ... COMMIT;`.
- `202612290002_append_only_and_guards/migration.sql`: wrapped in `BEGIN; SET LOCAL lock_timeout='10s'; SET LOCAL statement_timeout='60s'; ... COMMIT;`.
- Any future non-transactional DDL (e.g., `CREATE INDEX CONCURRENTLY`) must live in its own migration file without `BEGIN`/`COMMIT`.

## 4. Automated Backup & Scratch-DB Restore Verification
```bash
# Backup (writes .dump + .sha256, optional .age if BACKUP_AGE_RECIPIENT is set)
BACKUP_DATABASE_URL="$BACKUP_DATABASE_URL" BACKUP_DIR=./backups bash deploy/backup-db.sh

# Restore verification into ephemeral scratch DB (checks 29 tables, 19 enums, row minimums,
# 4 append-only triggers, 6 CHECK constraints, and live UPDATE/DELETE/TRUNCATE rejection probes)
ADMIN_PG_URL="postgresql://postgres@localhost:5432/postgres" BACKUP_DIR=./backups bash deploy/verify-restore.sh
```

## 5. Rollback Levels
1. **Level 1 — Instant Read Fallback (< 30s):** Set `CONTENT_SOURCE=file` in `/etc/hyphen-web.env` and restart `hyphen-web.service`. Zero DB changes.
2. **Level 2 — Release Rollback (< 30s):** Run `sudo deploy/rollback.sh` to repoint `/var/www/hyphen-web/current` to the previous release.
3. **Level 3 — Migration Rollback (Requires Verified Backup):**
   - Stop `hyphen-web.service` and switch to `CONTENT_SOURCE=file`.
   - Reverse migration 0002:
     ```bash
     psql "$MIGRATION_DATABASE_URL" -v ON_ERROR_STOP=1 -f prisma/rollback/202612290002_append_only_and_guards.down.sql
     npx prisma migrate resolve --rolled-back 202612290002_append_only_and_guards
     ```
   - Reverse migration 0001 (DESTRUCTIVE — drops all 29 app tables & 19 enums):
     ```bash
     PGOPTIONS="-c hyphen.confirm_destructive_rollback=YES" \
       psql "$MIGRATION_DATABASE_URL" -v ON_ERROR_STOP=1 \
       -f prisma/rollback/202612290001_phase2_init.down.sql
     npx prisma migrate resolve --rolled-back 202612290001_phase2_init
     ```
