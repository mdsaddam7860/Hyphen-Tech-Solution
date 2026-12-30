-- Phase 8 additive enum migration: introduce dedicated TWENTY_CRM_SYNC outbox channel.
-- Non-destructive: existing Lead, LeadOutboxJob, and LeadDeliveryAttempt rows are preserved.
ALTER TYPE "OutboxChannel" ADD VALUE IF NOT EXISTS 'TWENTY_CRM_SYNC';
