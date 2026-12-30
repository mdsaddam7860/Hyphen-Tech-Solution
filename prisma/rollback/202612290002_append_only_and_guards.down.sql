-- Rollback for: 202612290002_append_only_and_guards
-- Run ONLY as hyphen_migrator after setting CONTENT_SOURCE=file and stopping hyphen-web.service.
BEGIN;
SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '60s';

ALTER TABLE "SiteSetting"       DROP CONSTRAINT IF EXISTS chk_site_setting_secret_exclusivity;
ALTER TABLE "RedirectRule"      DROP CONSTRAINT IF EXISTS chk_redirect_status_and_destination;
ALTER TABLE "RedirectRule"      DROP CONSTRAINT IF EXISTS chk_redirect_source_leading_slash;
ALTER TABLE "ErpModuleApproval" DROP CONSTRAINT IF EXISTS chk_erp_module_approval_planned_status;
ALTER TABLE "PlatformApproval"  DROP CONSTRAINT IF EXISTS chk_platform_approval_planned_status;
ALTER TABLE "ServiceApproval"   DROP CONSTRAINT IF EXISTS chk_service_approval_planned_status;

DROP TRIGGER IF EXISTS trg_approval_history_no_truncate ON "ApprovalHistory";
DROP TRIGGER IF EXISTS trg_approval_history_no_update_delete ON "ApprovalHistory";
DROP TRIGGER IF EXISTS trg_audit_log_no_truncate ON "AuditLog";
DROP TRIGGER IF EXISTS trg_audit_log_no_update_delete ON "AuditLog";
DROP FUNCTION IF EXISTS prevent_immutable_log_mutation();
COMMIT;
