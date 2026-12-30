-- Migration: 202612290001_phase2_init
-- Transaction mode: EXPLICIT ATOMIC TRANSACTION

BEGIN;

SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '60s';

CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'EDITOR', 'SEO_MANAGER');
CREATE TYPE "SessionScope" AS ENUM ('FULL', 'MFA_SETUP_ONLY');
CREATE TYPE "ContentKind" AS ENUM ('PAGE', 'SERVICE', 'PLATFORM', 'INTEGRATION', 'INDUSTRY', 'REGION', 'ARTICLE', 'CASE_STUDY', 'LEGAL');
CREATE TYPE "WorkflowStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "ClaimKey" AS ENUM ('WORKING_TERMS', 'PRIOR_WORK', 'TOOLKIT_LINK');
CREATE TYPE "PublishDecision" AS ENUM ('YES', 'NO', 'PENDING');
CREATE TYPE "PublicServiceStatus" AS ENUM ('DELIVERED', 'OFFERED', 'IN_DEVELOPMENT');
CREATE TYPE "DeliveryModel" AS ENUM ('IN_HOUSE', 'IN_HOUSE_OR_CONTRACTOR', 'PARTNER', 'PLANNED');
CREATE TYPE "PlatformClaim" AS ENUM ('DELIVERED_EXPERIENCE', 'CAN_IMPLEMENT', 'NOT_OFFERED');
CREATE TYPE "DecisionSource" AS ENUM ('SEED_BASELINE', 'ADMIN_UI');
CREATE TYPE "ApprovalTargetType" AS ENUM ('SERVICE', 'PLATFORM', 'ERP_MODULE', 'CLAIM_GATE');
CREATE TYPE "FaqScope" AS ENUM ('HOME', 'SERVICE', 'PLATFORM', 'INTEGRATION', 'GENERAL');
CREATE TYPE "NavLocation" AS ENUM ('HEADER_PRIMARY', 'MOBILE_EXTRA', 'FOOTER_SERVICES', 'FOOTER_COMPANY', 'FOOTER_MARKETS', 'FOOTER_LEGAL');
CREATE TYPE "MediaStorageProvider" AS ENUM ('LOCAL', 'S3_COMPATIBLE');
CREATE TYPE "SchemaType" AS ENUM ('WEB_PAGE', 'SERVICE', 'CONTACT_PAGE', 'BLOG_POSTING', 'ARTICLE');
CREATE TYPE "RegionalTarget" AS ENUM ('GLOBAL', 'INDIA', 'UAE');
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST', 'SPAM');
CREATE TYPE "OutboxChannel" AS ENUM ('RESEND_INTERNAL', 'HUBSPOT_SYNC', 'META_CAPI');
CREATE TYPE "OutboxStatus" AS ENUM ('PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'DEAD_LETTER', 'SKIPPED');

CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
    "totpEnabled" BOOLEAN NOT NULL DEFAULT false,
    "totpSecretEnc" TEXT,
    "totpKeyVersion" INTEGER NOT NULL DEFAULT 1,
    "totpBackupCodesHash" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "totpVerifiedAt" TIMESTAMP(3),
    "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "lastSeenAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "deletedById" TEXT,
    "invitedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "UserInvite" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "invitedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UserInvite_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "csrfSecret" TEXT NOT NULL,
    "scope" "SessionScope" NOT NULL DEFAULT 'FULL'::"SessionScope",
    "ipHash" TEXT,
    "userAgent" TEXT,
    "lastActiveAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "actorRole" "Role",
    "actorEmailSnapshot" TEXT,
    "actorNameSnapshot" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "targetLabel" TEXT,
    "diffJson" JSONB,
    "ipHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ContentEntry" (
    "id" TEXT NOT NULL,
    "kind" "ContentKind" NOT NULL,
    "slug" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "combinedTitle" TEXT,
    "label" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "eyebrow" TEXT,
    "evidenceLabel" TEXT,
    "serviceKey" TEXT,
    "parentPath" TEXT,
    "relatedPaths" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "blocksJson" JSONB NOT NULL,
    "workflowStatus" "WorkflowStatus" NOT NULL DEFAULT 'DRAFT'::"WorkflowStatus",
    "publishedAt" TIMESTAMP(3),
    "contentUpdatedAt" TEXT NOT NULL,
    "requiredClaimKey" "ClaimKey",
    "requiredPlatformKeys" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "inDevelopmentDefault" BOOLEAN NOT NULL DEFAULT false,
    "noSitemap" BOOLEAN NOT NULL DEFAULT false,
    "productNamesNote" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "updatedById" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ContentEntry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ContentRevision" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "snapshotJson" JSONB NOT NULL,
    "changeNote" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ContentRevision_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ServiceCategory" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ServiceCategory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "HomeCard" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "href" TEXT NOT NULL,
    "cta" TEXT NOT NULL,
    "serviceKeys" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "HomeCard_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ServiceCatalogItem" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "pageSlug" TEXT NOT NULL,
    "entryId" TEXT,
    "anchor" TEXT,
    "title" TEXT NOT NULL,
    "navLabel" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "inDevelopmentFlag" BOOLEAN NOT NULL DEFAULT false,
    "showInNav" BOOLEAN NOT NULL DEFAULT true,
    "showOnHomepage" BOOLEAN NOT NULL DEFAULT true,
    "showInSitemap" BOOLEAN NOT NULL DEFAULT true,
    "regions" TEXT[] NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ServiceCatalogItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ServiceApproval" (
    "id" TEXT NOT NULL,
    "serviceKey" TEXT NOT NULL,
    "publish" "PublishDecision" NOT NULL DEFAULT 'PENDING'::"PublishDecision",
    "publicStatus" "PublicServiceStatus",
    "delivery" "DeliveryModel",
    "evidence" TEXT,
    "wordingApproved" BOOLEAN NOT NULL DEFAULT false,
    "finalApproval" BOOLEAN NOT NULL DEFAULT false,
    "decisionSource" "DecisionSource" NOT NULL DEFAULT 'SEED_BASELINE'::"DecisionSource",
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ServiceApproval_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlatformCatalogItem" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "href" TEXT NOT NULL,
    "entryId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PlatformCatalogItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlatformApproval" (
    "id" TEXT NOT NULL,
    "platformKey" TEXT NOT NULL,
    "publish" "PublishDecision" NOT NULL DEFAULT 'PENDING'::"PublishDecision",
    "publicStatus" "PublicServiceStatus",
    "delivery" "DeliveryModel",
    "evidence" TEXT,
    "wordingApproved" BOOLEAN NOT NULL DEFAULT false,
    "finalApproval" BOOLEAN NOT NULL DEFAULT false,
    "canDeliver" BOOLEAN NOT NULL DEFAULT false,
    "acceptingProjects" BOOLEAN NOT NULL DEFAULT false,
    "claim" "PlatformClaim",
    "decisionSource" "DecisionSource" NOT NULL DEFAULT 'SEED_BASELINE'::"DecisionSource",
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PlatformApproval_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ErpSector" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "care" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ErpSector_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ErpModule" (
    "id" TEXT NOT NULL,
    "sectorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ErpModule_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ErpModuleApproval" (
    "id" TEXT NOT NULL,
    "moduleKey" TEXT NOT NULL,
    "publish" "PublishDecision" NOT NULL DEFAULT 'PENDING'::"PublishDecision",
    "publicStatus" "PublicServiceStatus",
    "delivery" "DeliveryModel",
    "evidence" TEXT,
    "wordingApproved" BOOLEAN NOT NULL DEFAULT false,
    "finalApproval" BOOLEAN NOT NULL DEFAULT false,
    "decisionSource" "DecisionSource" NOT NULL DEFAULT 'SEED_BASELINE'::"DecisionSource",
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ErpModuleApproval_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClaimGate" (
    "key" "ClaimKey" NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "isConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "evidenceNote" TEXT,
    "decisionSource" "DecisionSource" NOT NULL DEFAULT 'SEED_BASELINE'::"DecisionSource",
    "confirmedById" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ClaimGate_pkey" PRIMARY KEY ("key")
);

CREATE TABLE "ApprovalHistory" (
    "id" TEXT NOT NULL,
    "targetType" "ApprovalTargetType" NOT NULL,
    "targetKey" TEXT NOT NULL,
    "previousStateJson" JSONB,
    "newStateJson" JSONB NOT NULL,
    "reason" TEXT,
    "actorId" TEXT,
    "actorEmailSnapshot" TEXT,
    "actorNameSnapshot" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ApprovalHistory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "IndustryWorkflow" (
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "care" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "IndustryWorkflow_pkey" PRIMARY KEY ("slug")
);

CREATE TABLE "FaqItem" (
    "id" TEXT NOT NULL,
    "scope" "FaqScope" NOT NULL,
    "entryId" TEXT,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "requiredClaimKey" "ClaimKey",
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "workflowStatus" "WorkflowStatus" NOT NULL DEFAULT 'PUBLISHED'::"WorkflowStatus",
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FaqItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "NavigationItem" (
    "id" TEXT NOT NULL,
    "location" "NavLocation" NOT NULL,
    "label" TEXT NOT NULL,
    "href" TEXT NOT NULL,
    "linkedEntryId" TEXT,
    "parentId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isVisible" BOOLEAN NOT NULL DEFAULT true,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "NavigationItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MediaAsset" (
    "id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "provider" "MediaStorageProvider" NOT NULL DEFAULT 'LOCAL'::"MediaStorageProvider",
    "publicUrl" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "altText" TEXT,
    "isDecorative" BOOLEAN NOT NULL DEFAULT false,
    "caption" TEXT,
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MediaAsset_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SeoMetadata" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "metaTitle" TEXT NOT NULL,
    "metaDescription" TEXT NOT NULL,
    "focusKeyword" TEXT,
    "secondaryKeywords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "canonicalUrl" TEXT,
    "allowIndexing" BOOLEAN NOT NULL DEFAULT true,
    "includeInSitemap" BOOLEAN NOT NULL DEFAULT true,
    "ogTitle" TEXT,
    "ogDescription" TEXT,
    "ogImageAssetId" TEXT,
    "schemaType" "SchemaType" NOT NULL DEFAULT 'WEB_PAGE'::"SchemaType",
    "jsonLdOverride" JSONB,
    "regionalTarget" "RegionalTarget" NOT NULL DEFAULT 'GLOBAL'::"RegionalTarget",
    "regionalKeywords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SeoMetadata_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RedirectRule" (
    "id" TEXT NOT NULL,
    "sourcePath" TEXT NOT NULL,
    "destinationPath" TEXT,
    "statusCode" INTEGER NOT NULL DEFAULT 301,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "hitCount" INTEGER NOT NULL DEFAULT 0,
    "lastHitAt" TIMESTAMP(3),
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RedirectRule_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "referenceCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "service" TEXT NOT NULL,
    "systems" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "message" TEXT NOT NULL,
    "phone" TEXT NOT NULL DEFAULT '',
    "sourcePage" TEXT NOT NULL DEFAULT '',
    "utmSource" TEXT NOT NULL DEFAULT '',
    "utmMedium" TEXT NOT NULL DEFAULT '',
    "utmCampaign" TEXT NOT NULL DEFAULT '',
    "consentAt" TIMESTAMP(3) NOT NULL,
    "consentTextVersion" TEXT NOT NULL,
    "status" "LeadStatus" NOT NULL DEFAULT 'NEW'::"LeadStatus",
    "assignedToId" TEXT,
    "nextFollowUpAt" TIMESTAMP(3),
    "hubspotContactId" TEXT,
    "hubspotDealId" TEXT,
    "hubspotSyncStatus" "OutboxStatus" NOT NULL DEFAULT 'PENDING'::"OutboxStatus",
    "emailSyncStatus" "OutboxStatus" NOT NULL DEFAULT 'PENDING'::"OutboxStatus",
    "ipHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LeadNote" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "authorId" TEXT,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LeadNote_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LeadOutboxJob" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "channel" "OutboxChannel" NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "status" "OutboxStatus" NOT NULL DEFAULT 'PENDING'::"OutboxStatus",
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "nextRetryAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedAt" TIMESTAMP(3),
    "lastAttemptAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "providerMessageId" TEXT,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "LeadOutboxJob_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LeadDeliveryAttempt" (
    "id" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "channel" "OutboxChannel" NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "triggeredBy" TEXT NOT NULL DEFAULT 'AUTOMATIC',
    "triggeredByUserId" TEXT,
    "succeeded" BOOLEAN NOT NULL,
    "httpStatus" INTEGER,
    "providerMessageId" TEXT,
    "errorSummary" TEXT,
    "durationMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LeadDeliveryAttempt_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SiteSetting" (
    "key" TEXT NOT NULL,
    "valueJson" JSONB,
    "encryptedValue" TEXT,
    "keyVersion" INTEGER NOT NULL DEFAULT 1,
    "isSecret" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SiteSetting_pkey" PRIMARY KEY ("key")
);

CREATE TABLE "RateLimitEvent" (
    "id" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RateLimitEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_role_isActive_idx" ON "User"("role", "isActive");
CREATE INDEX "User_isActive_deletedAt_idx" ON "User"("isActive", "deletedAt");
CREATE INDEX "User_lockedUntil_idx" ON "User"("lockedUntil");
CREATE UNIQUE INDEX "UserInvite_tokenHash_key" ON "UserInvite"("tokenHash");
CREATE INDEX "UserInvite_email_expiresAt_idx" ON "UserInvite"("email", "expiresAt");
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");
CREATE INDEX "Session_userId_revokedAt_idx" ON "Session"("userId", "revokedAt");
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt" DESC);
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt" DESC);
CREATE INDEX "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt" DESC);
CREATE UNIQUE INDEX "ContentEntry_path_key" ON "ContentEntry"("path");
CREATE UNIQUE INDEX "ContentEntry_kind_slug_key" ON "ContentEntry"("kind", "slug");
CREATE INDEX "ContentEntry_kind_workflowStatus_deletedAt_idx" ON "ContentEntry"("kind", "workflowStatus", "deletedAt");
CREATE INDEX "ContentEntry_workflowStatus_updatedAt_idx" ON "ContentEntry"("workflowStatus", "updatedAt" DESC);
CREATE UNIQUE INDEX "ContentRevision_entryId_versionNumber_key" ON "ContentRevision"("entryId", "versionNumber");
CREATE INDEX "ContentRevision_entryId_createdAt_idx" ON "ContentRevision"("entryId", "createdAt" DESC);
CREATE INDEX "ServiceCategory_sortOrder_idx" ON "ServiceCategory"("sortOrder");
CREATE INDEX "HomeCard_sortOrder_idx" ON "HomeCard"("sortOrder");
CREATE INDEX "ServiceCatalogItem_categoryId_sortOrder_idx" ON "ServiceCatalogItem"("categoryId", "sortOrder");
CREATE INDEX "ServiceCatalogItem_pageSlug_sortOrder_idx" ON "ServiceCatalogItem"("pageSlug", "sortOrder");
CREATE UNIQUE INDEX "ServiceApproval_serviceKey_key" ON "ServiceApproval"("serviceKey");
CREATE INDEX "ServiceApproval_publish_finalApproval_idx" ON "ServiceApproval"("publish", "finalApproval");
CREATE UNIQUE INDEX "PlatformCatalogItem_entryId_key" ON "PlatformCatalogItem"("entryId");
CREATE INDEX "PlatformCatalogItem_sortOrder_idx" ON "PlatformCatalogItem"("sortOrder");
CREATE UNIQUE INDEX "PlatformApproval_platformKey_key" ON "PlatformApproval"("platformKey");
CREATE INDEX "PlatformApproval_publish_finalApproval_idx" ON "PlatformApproval"("publish", "finalApproval");
CREATE INDEX "ErpSector_sortOrder_idx" ON "ErpSector"("sortOrder");
CREATE INDEX "ErpModule_sectorId_sortOrder_idx" ON "ErpModule"("sectorId", "sortOrder");
CREATE UNIQUE INDEX "ErpModuleApproval_moduleKey_key" ON "ErpModuleApproval"("moduleKey");
CREATE INDEX "ErpModuleApproval_publish_finalApproval_idx" ON "ErpModuleApproval"("publish", "finalApproval");
CREATE INDEX "ApprovalHistory_targetType_targetKey_createdAt_idx" ON "ApprovalHistory"("targetType", "targetKey", "createdAt" DESC);
CREATE INDEX "ApprovalHistory_createdAt_idx" ON "ApprovalHistory"("createdAt" DESC);
CREATE INDEX "IndustryWorkflow_sortOrder_idx" ON "IndustryWorkflow"("sortOrder");
CREATE UNIQUE INDEX "FaqItem_scope_question_key" ON "FaqItem"("scope", "question");
CREATE INDEX "FaqItem_scope_workflowStatus_sortOrder_idx" ON "FaqItem"("scope", "workflowStatus", "sortOrder");
CREATE INDEX "FaqItem_entryId_sortOrder_idx" ON "FaqItem"("entryId", "sortOrder");
CREATE UNIQUE INDEX "NavigationItem_location_href_key" ON "NavigationItem"("location", "href");
CREATE INDEX "NavigationItem_location_isVisible_sortOrder_idx" ON "NavigationItem"("location", "isVisible", "sortOrder");
CREATE UNIQUE INDEX "MediaAsset_storageKey_key" ON "MediaAsset"("storageKey");
CREATE INDEX "MediaAsset_createdAt_idx" ON "MediaAsset"("createdAt" DESC);
CREATE INDEX "MediaAsset_isDecorative_altText_idx" ON "MediaAsset"("isDecorative", "altText");
CREATE UNIQUE INDEX "SeoMetadata_entryId_key" ON "SeoMetadata"("entryId");
CREATE INDEX "SeoMetadata_allowIndexing_includeInSitemap_idx" ON "SeoMetadata"("allowIndexing", "includeInSitemap");
CREATE INDEX "SeoMetadata_regionalTarget_idx" ON "SeoMetadata"("regionalTarget");
CREATE UNIQUE INDEX "RedirectRule_sourcePath_key" ON "RedirectRule"("sourcePath");
CREATE INDEX "RedirectRule_isActive_sourcePath_idx" ON "RedirectRule"("isActive", "sourcePath");
CREATE UNIQUE INDEX "Lead_referenceCode_key" ON "Lead"("referenceCode");
CREATE INDEX "Lead_createdAt_idx" ON "Lead"("createdAt" DESC);
CREATE INDEX "Lead_status_createdAt_idx" ON "Lead"("status", "createdAt" DESC);
CREATE INDEX "Lead_hubspotSyncStatus_createdAt_idx" ON "Lead"("hubspotSyncStatus", "createdAt" DESC);
CREATE INDEX "Lead_emailSyncStatus_createdAt_idx" ON "Lead"("emailSyncStatus", "createdAt" DESC);
CREATE INDEX "Lead_email_idx" ON "Lead"("email");
CREATE INDEX "LeadNote_leadId_createdAt_idx" ON "LeadNote"("leadId", "createdAt" DESC);
CREATE UNIQUE INDEX "LeadOutboxJob_idempotencyKey_key" ON "LeadOutboxJob"("idempotencyKey");
CREATE UNIQUE INDEX "LeadOutboxJob_leadId_channel_key" ON "LeadOutboxJob"("leadId", "channel");
CREATE INDEX "LeadOutboxJob_status_nextRetryAt_idx" ON "LeadOutboxJob"("status", "nextRetryAt");
CREATE INDEX "LeadOutboxJob_channel_status_idx" ON "LeadOutboxJob"("channel", "status");
CREATE INDEX "LeadDeliveryAttempt_leadId_createdAt_idx" ON "LeadDeliveryAttempt"("leadId", "createdAt" DESC);
CREATE INDEX "LeadDeliveryAttempt_jobId_attemptNumber_idx" ON "LeadDeliveryAttempt"("jobId", "attemptNumber");
CREATE INDEX "RateLimitEvent_scopeKey_createdAt_idx" ON "RateLimitEvent"("scopeKey", "createdAt");
CREATE INDEX "RateLimitEvent_expiresAt_idx" ON "RateLimitEvent"("expiresAt");

ALTER TABLE "User" ADD CONSTRAINT "User_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "UserInvite" ADD CONSTRAINT "UserInvite_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ContentEntry" ADD CONSTRAINT "ContentEntry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ContentEntry" ADD CONSTRAINT "ContentEntry_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ContentRevision" ADD CONSTRAINT "ContentRevision_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "ContentEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ContentRevision" ADD CONSTRAINT "ContentRevision_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ServiceCatalogItem" ADD CONSTRAINT "ServiceCatalogItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ServiceCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ServiceCatalogItem" ADD CONSTRAINT "ServiceCatalogItem_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "ContentEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ServiceApproval" ADD CONSTRAINT "ServiceApproval_serviceKey_fkey" FOREIGN KEY ("serviceKey") REFERENCES "ServiceCatalogItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlatformCatalogItem" ADD CONSTRAINT "PlatformCatalogItem_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "ContentEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PlatformApproval" ADD CONSTRAINT "PlatformApproval_platformKey_fkey" FOREIGN KEY ("platformKey") REFERENCES "PlatformCatalogItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ErpModule" ADD CONSTRAINT "ErpModule_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "ErpSector"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ErpModuleApproval" ADD CONSTRAINT "ErpModuleApproval_moduleKey_fkey" FOREIGN KEY ("moduleKey") REFERENCES "ErpModule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ApprovalHistory" ADD CONSTRAINT "ApprovalHistory_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FaqItem" ADD CONSTRAINT "FaqItem_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "ContentEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NavigationItem" ADD CONSTRAINT "NavigationItem_linkedEntryId_fkey" FOREIGN KEY ("linkedEntryId") REFERENCES "ContentEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "NavigationItem" ADD CONSTRAINT "NavigationItem_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "NavigationItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SeoMetadata" ADD CONSTRAINT "SeoMetadata_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "ContentEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SeoMetadata" ADD CONSTRAINT "SeoMetadata_ogImageAssetId_fkey" FOREIGN KEY ("ogImageAssetId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LeadNote" ADD CONSTRAINT "LeadNote_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeadNote" ADD CONSTRAINT "LeadNote_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LeadOutboxJob" ADD CONSTRAINT "LeadOutboxJob_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeadDeliveryAttempt" ADD CONSTRAINT "LeadDeliveryAttempt_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeadDeliveryAttempt" ADD CONSTRAINT "LeadDeliveryAttempt_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "LeadOutboxJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
