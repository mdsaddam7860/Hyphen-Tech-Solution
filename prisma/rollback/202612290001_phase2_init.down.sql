-- Rollback for: 202612290001_phase2_init (DESTRUCTIVE — drops all 29 app tables & 19 enums)
-- Run 202612290002_append_only_and_guards.down.sql FIRST.
-- Run with: PGOPTIONS="-c hyphen.confirm_destructive_rollback=YES" psql "$MIGRATION_DATABASE_URL" -v ON_ERROR_STOP=1 -f prisma/rollback/202612290001_phase2_init.down.sql
BEGIN;
SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '120s';

DO $$
BEGIN
  IF current_setting('hyphen.confirm_destructive_rollback', true) IS DISTINCT FROM 'YES' THEN
    RAISE EXCEPTION 'Aborted: set hyphen.confirm_destructive_rollback = YES before executing destructive init rollback.';
  END IF;
END;
$$;

DROP TABLE IF EXISTS "LeadDeliveryAttempt";
DROP TABLE IF EXISTS "LeadOutboxJob";
DROP TABLE IF EXISTS "LeadNote";
DROP TABLE IF EXISTS "Lead";
DROP TABLE IF EXISTS "RedirectRule";
DROP TABLE IF EXISTS "SeoMetadata";
DROP TABLE IF EXISTS "MediaAsset";
DROP TABLE IF EXISTS "NavigationItem";
DROP TABLE IF EXISTS "FaqItem";
DROP TABLE IF EXISTS "IndustryWorkflow";
DROP TABLE IF EXISTS "ApprovalHistory";
DROP TABLE IF EXISTS "ClaimGate";
DROP TABLE IF EXISTS "ErpModuleApproval";
DROP TABLE IF EXISTS "ErpModule";
DROP TABLE IF EXISTS "ErpSector";
DROP TABLE IF EXISTS "PlatformApproval";
DROP TABLE IF EXISTS "PlatformCatalogItem";
DROP TABLE IF EXISTS "ServiceApproval";
DROP TABLE IF EXISTS "ServiceCatalogItem";
DROP TABLE IF EXISTS "HomeCard";
DROP TABLE IF EXISTS "ServiceCategory";
DROP TABLE IF EXISTS "ContentRevision";
DROP TABLE IF EXISTS "ContentEntry";
DROP TABLE IF EXISTS "AuditLog";
DROP TABLE IF EXISTS "Session";
DROP TABLE IF EXISTS "UserInvite";
DROP TABLE IF EXISTS "RateLimitEvent";
DROP TABLE IF EXISTS "SiteSetting";
DROP TABLE IF EXISTS "User";

DROP TYPE IF EXISTS "OutboxStatus";
DROP TYPE IF EXISTS "OutboxChannel";
DROP TYPE IF EXISTS "LeadStatus";
DROP TYPE IF EXISTS "RegionalTarget";
DROP TYPE IF EXISTS "SchemaType";
DROP TYPE IF EXISTS "MediaStorageProvider";
DROP TYPE IF EXISTS "NavLocation";
DROP TYPE IF EXISTS "FaqScope";
DROP TYPE IF EXISTS "ApprovalTargetType";
DROP TYPE IF EXISTS "DecisionSource";
DROP TYPE IF EXISTS "PlatformClaim";
DROP TYPE IF EXISTS "DeliveryModel";
DROP TYPE IF EXISTS "PublicServiceStatus";
DROP TYPE IF EXISTS "PublishDecision";
DROP TYPE IF EXISTS "ClaimKey";
DROP TYPE IF EXISTS "WorkflowStatus";
DROP TYPE IF EXISTS "ContentKind";
DROP TYPE IF EXISTS "SessionScope";
DROP TYPE IF EXISTS "Role";
COMMIT;
