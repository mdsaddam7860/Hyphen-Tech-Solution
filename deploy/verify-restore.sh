#!/usr/bin/env bash
set -euo pipefail
ADMIN_PG_URL="${ADMIN_PG_URL:-}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/hyphen-web}"
DUMP_FILE="${1:-$(ls -1t "${BACKUP_DIR}"/hyphen_db_*.dump 2>/dev/null | head -n 1 || true)}"

[ -n "$ADMIN_PG_URL" ] || { echo "Missing ADMIN_PG_URL"; exit 1; }
[ -n "$DUMP_FILE" ] && [ -f "$DUMP_FILE" ] || { echo "Backup dump not found: ${DUMP_FILE}"; exit 1; }
[ -f "${DUMP_FILE}.sha256" ] && (cd "$(dirname "$DUMP_FILE")" && sha256sum -c "$(basename "$DUMP_FILE").sha256")

SCRATCH_DB="hyphen_restore_verify_$$"
SCRATCH_URL="$(node -e 'const u = new URL(process.argv[1]); u.pathname = "/" + process.argv[2]; console.log(u.toString());' "$ADMIN_PG_URL" "$SCRATCH_DB")"
cleanup() { psql "$ADMIN_PG_URL" -v ON_ERROR_STOP=0 -c "DROP DATABASE IF EXISTS \"${SCRATCH_DB}\" WITH (FORCE);" >/dev/null 2>&1 || true; }
trap cleanup EXIT

psql "$ADMIN_PG_URL" -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"${SCRATCH_DB}\";"
pg_restore --exit-on-error --no-owner --no-privileges -d "$SCRATCH_URL" "$DUMP_FILE"

psql "$SCRATCH_URL" -v ON_ERROR_STOP=1 <<'SQL'
DO $$
DECLARE
  app_tables int; enum_count int; trig_count int; chk_count int; c int;
BEGIN
  SELECT count(*) INTO app_tables FROM information_schema.tables
   WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> '_prisma_migrations';
  IF app_tables <> 29 THEN RAISE EXCEPTION 'Expected 29 application tables, found %', app_tables; END IF;

  SELECT count(*) INTO enum_count FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
   WHERE n.nspname = 'public' AND t.typtype = 'e';
  IF enum_count <> 19 THEN RAISE EXCEPTION 'Expected 19 enums, found %', enum_count; END IF;

  SELECT count(*) INTO c FROM "ServiceCategory";      IF c < 4  THEN RAISE EXCEPTION 'ServiceCategory too low: %', c; END IF;
  SELECT count(*) INTO c FROM "HomeCard";             IF c < 6  THEN RAISE EXCEPTION 'HomeCard too low: %', c; END IF;
  SELECT count(*) INTO c FROM "ServiceCatalogItem";   IF c < 33 THEN RAISE EXCEPTION 'ServiceCatalogItem too low: %', c; END IF;
  SELECT count(*) INTO c FROM "ServiceApproval";      IF c < 33 THEN RAISE EXCEPTION 'ServiceApproval too low: %', c; END IF;
  SELECT count(*) INTO c FROM "PlatformCatalogItem";  IF c < 10 THEN RAISE EXCEPTION 'PlatformCatalogItem too low: %', c; END IF;
  SELECT count(*) INTO c FROM "PlatformApproval";     IF c < 10 THEN RAISE EXCEPTION 'PlatformApproval too low: %', c; END IF;
  SELECT count(*) INTO c FROM "ErpSector";            IF c < 3  THEN RAISE EXCEPTION 'ErpSector too low: %', c; END IF;
  SELECT count(*) INTO c FROM "ErpModule";            IF c < 12 THEN RAISE EXCEPTION 'ErpModule too low: %', c; END IF;
  SELECT count(*) INTO c FROM "ErpModuleApproval";    IF c < 12 THEN RAISE EXCEPTION 'ErpModuleApproval too low: %', c; END IF;
  SELECT count(*) INTO c FROM "ClaimGate";            IF c < 3  THEN RAISE EXCEPTION 'ClaimGate too low: %', c; END IF;
  SELECT count(*) INTO c FROM "ContentEntry";         IF c < 53 THEN RAISE EXCEPTION 'ContentEntry too low: %', c; END IF;
  SELECT count(*) INTO c FROM "SeoMetadata";          IF c < 53 THEN RAISE EXCEPTION 'SeoMetadata too low: %', c; END IF;
  SELECT count(*) INTO c FROM "IndustryWorkflow";     IF c < 6  THEN RAISE EXCEPTION 'IndustryWorkflow too low: %', c; END IF;
  SELECT count(*) INTO c FROM "FaqItem";              IF c < 5  THEN RAISE EXCEPTION 'FaqItem too low: %', c; END IF;
  SELECT count(*) INTO c FROM "NavigationItem";       IF c < 34 THEN RAISE EXCEPTION 'NavigationItem too low: %', c; END IF;
  SELECT count(*) INTO c FROM "SiteSetting";          IF c < 11 THEN RAISE EXCEPTION 'SiteSetting too low: %', c; END IF;
  SELECT count(*) INTO c FROM "ApprovalHistory";      IF c < 58 THEN RAISE EXCEPTION 'ApprovalHistory too low: %', c; END IF;

  SELECT count(*) INTO trig_count FROM pg_trigger
   WHERE tgname IN ('trg_audit_log_no_update_delete','trg_audit_log_no_truncate','trg_approval_history_no_update_delete','trg_approval_history_no_truncate')
     AND NOT tgisinternal;
  IF trig_count <> 4 THEN RAISE EXCEPTION 'Expected 4 triggers, found %', trig_count; END IF;

  SELECT count(*) INTO chk_count FROM pg_constraint
   WHERE conname IN ('chk_service_approval_planned_status','chk_platform_approval_planned_status','chk_erp_module_approval_planned_status','chk_redirect_source_leading_slash','chk_redirect_status_and_destination','chk_site_setting_secret_exclusivity');
  IF chk_count <> 6 THEN RAISE EXCEPTION 'Expected 6 CHECK constraints, found %', chk_count; END IF;

  INSERT INTO "AuditLog" ("id","action","entityType") VALUES ('restore_probe_audit','restore.probe','System');
  BEGIN UPDATE "AuditLog" SET "action"='x' WHERE "id"='restore_probe_audit'; RAISE EXCEPTION 'AuditLog UPDATE not blocked'; EXCEPTION WHEN SQLSTATE '55000' THEN NULL; END;
  BEGIN DELETE FROM "AuditLog" WHERE "id"='restore_probe_audit'; RAISE EXCEPTION 'AuditLog DELETE not blocked'; EXCEPTION WHEN SQLSTATE '55000' THEN NULL; END;
  BEGIN TRUNCATE "AuditLog"; RAISE EXCEPTION 'AuditLog TRUNCATE not blocked'; EXCEPTION WHEN SQLSTATE '55000' THEN NULL; END;

  INSERT INTO "ApprovalHistory" ("id","targetType","targetKey","newStateJson") VALUES ('restore_probe_ah','SERVICE','probe','{}'::jsonb);
  BEGIN UPDATE "ApprovalHistory" SET "reason"='x' WHERE "id"='restore_probe_ah'; RAISE EXCEPTION 'ApprovalHistory UPDATE not blocked'; EXCEPTION WHEN SQLSTATE '55000' THEN NULL; END;
  BEGIN DELETE FROM "ApprovalHistory" WHERE "id"='restore_probe_ah'; RAISE EXCEPTION 'ApprovalHistory DELETE not blocked'; EXCEPTION WHEN SQLSTATE '55000' THEN NULL; END;
  BEGIN TRUNCATE "ApprovalHistory"; RAISE EXCEPTION 'ApprovalHistory TRUNCATE not blocked'; EXCEPTION WHEN SQLSTATE '55000' THEN NULL; END;

  RAISE NOTICE 'Restore verification PASSED.';
END;
$$;
SQL
