-- Migration: 202612290002_append_only_and_guards
-- Transaction mode: EXPLICIT ATOMIC TRANSACTION

BEGIN;

SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '60s';

CREATE OR REPLACE FUNCTION prevent_immutable_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Table "%" is append-only; % operations are prohibited.',
    TG_TABLE_NAME, TG_OP
    USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_log_no_update_delete ON "AuditLog";
CREATE TRIGGER trg_audit_log_no_update_delete
BEFORE UPDATE OR DELETE ON "AuditLog"
FOR EACH ROW
EXECUTE FUNCTION prevent_immutable_log_mutation();

DROP TRIGGER IF EXISTS trg_audit_log_no_truncate ON "AuditLog";
CREATE TRIGGER trg_audit_log_no_truncate
BEFORE TRUNCATE ON "AuditLog"
FOR EACH STATEMENT
EXECUTE FUNCTION prevent_immutable_log_mutation();

DROP TRIGGER IF EXISTS trg_approval_history_no_update_delete ON "ApprovalHistory";
CREATE TRIGGER trg_approval_history_no_update_delete
BEFORE UPDATE OR DELETE ON "ApprovalHistory"
FOR EACH ROW
EXECUTE FUNCTION prevent_immutable_log_mutation();

DROP TRIGGER IF EXISTS trg_approval_history_no_truncate ON "ApprovalHistory";
CREATE TRIGGER trg_approval_history_no_truncate
BEFORE TRUNCATE ON "ApprovalHistory"
FOR EACH STATEMENT
EXECUTE FUNCTION prevent_immutable_log_mutation();

ALTER TABLE "ServiceApproval"
  ADD CONSTRAINT chk_service_approval_planned_status
  CHECK (("delivery" IS DISTINCT FROM 'PLANNED') OR ("publicStatus" IS NOT NULL AND "publicStatus" = 'IN_DEVELOPMENT'));

ALTER TABLE "PlatformApproval"
  ADD CONSTRAINT chk_platform_approval_planned_status
  CHECK (("delivery" IS DISTINCT FROM 'PLANNED') OR ("publicStatus" IS NOT NULL AND "publicStatus" = 'IN_DEVELOPMENT'));

ALTER TABLE "ErpModuleApproval"
  ADD CONSTRAINT chk_erp_module_approval_planned_status
  CHECK (("delivery" IS DISTINCT FROM 'PLANNED') OR ("publicStatus" IS NOT NULL AND "publicStatus" = 'IN_DEVELOPMENT'));

ALTER TABLE "RedirectRule"
  ADD CONSTRAINT chk_redirect_source_leading_slash
  CHECK ("sourcePath" LIKE '/%');

ALTER TABLE "RedirectRule"
  ADD CONSTRAINT chk_redirect_status_and_destination
  CHECK (
    ("statusCode" = 410 AND "destinationPath" IS NULL)
    OR ("statusCode" IN (301, 302, 307, 308) AND "destinationPath" IS NOT NULL AND "destinationPath" <> '' AND lower("sourcePath") <> lower("destinationPath"))
  );

ALTER TABLE "SiteSetting"
  ADD CONSTRAINT chk_site_setting_secret_exclusivity
  CHECK (
    ("isSecret" = false AND "encryptedValue" IS NULL)
    OR ("isSecret" = true AND "valueJson" IS NULL AND "encryptedValue" IS NOT NULL)
  );

COMMIT;
