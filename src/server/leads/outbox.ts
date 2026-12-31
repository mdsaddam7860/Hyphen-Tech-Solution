import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import type { OutboxChannel, OutboxStatus } from "@prisma/client";
import { emailFor } from "@/lib/leads/resend";
import type { Lead as LeadPayload } from "@/lib/leads/types";
import { prisma } from "@/server/db/prisma";
import { decryptSecret, hmacIpHash } from "@/server/security/crypto";
import { getTwentyRuntimeConfig, syncEnquiryToTwentyCrm } from "./twenty-crm";

const BACKOFF_MS = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000, 6 * 60 * 60_000];
const STALE_PROCESSING_MS = 10 * 60_000;
const DUPLICATE_WINDOW_MS = 5 * 60_000;

function sha256(value: string): string {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

export function computeBackoffWithJitter(attemptCount: number, nowMs = Date.now(), jitterFn?: (max: number) => number): Date {
  const idx = Math.min(Math.max(attemptCount - 1, 0), BACKOFF_MS.length - 1);
  const base = BACKOFF_MS[idx] ?? 60_000;
  const maxJitter = Math.max(1, Math.floor(base * 0.15));
  const jitter = jitterFn ? jitterFn(maxJitter * 2 + 1) - maxJitter : randomInt(0, maxJitter * 2 + 1) - maxJitter;
  return new Date(nowMs + Math.max(5_000, base + jitter));
}

function generateReferenceCode(): string {
  const year = new Date().getUTCFullYear();
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `HYP-${year}-${suffix}`;
}

function formatMarker(ids: { personId?: string | null; companyId?: string | null; opportunityId?: string | null }): string | null {
  const parts = [
    ids.personId ? `person:${ids.personId}` : null,
    ids.companyId ? `company:${ids.companyId}` : null,
    ids.opportunityId ? `opp:${ids.opportunityId}` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(";") : null;
}

export async function getResendConfig(): Promise<{ key: string; to: string; from: string; url: string } | null> {
  const production = process.env.SITE_ENV === "production";
  let key = process.env.RESEND_API_KEY?.trim() || "";
  const to = process.env.ENQUIRY_TO?.trim() || "";
  const from = process.env.ENQUIRY_FROM?.trim() || "";

  if (!key && process.env.DATABASE_URL) {
    try {
      const row = await prisma.siteSetting.findUnique({ where: { key: "secret.resend_api_key" } });
      if (row?.isSecret && row.encryptedValue) key = decryptSecret(row.encryptedValue);
    } catch {
      // ignore
    }
  }
  if (!key || !to || !from) return null;
  const url = (!production && process.env.RESEND_API_URL) || "https://api.resend.com/emails";
  return { key, to, from, url };
}

/**
 * Transactionally persists Lead + Outbox jobs in one database transaction with a
 * short duplicate-submission guard (5-minute window for identical email+service+message).
 * Does NOT block or fire-and-forget external calls inside request handling; worker/cron drains jobs.
 */
export async function persistLeadWithOutbox(
  payload: LeadPayload,
  visitorIp: string,
): Promise<{ leadId: string; referenceCode: string; deduplicated?: boolean }> {
  const ipHash = hmacIpHash(visitorIp);
  const windowSince = new Date(Date.now() - DUPLICATE_WINDOW_MS);

  const recentDuplicate = await prisma.lead.findFirst({
    where: {
      email: payload.email.toLowerCase(),
      service: payload.service,
      message: payload.message,
      createdAt: { gte: windowSince },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, referenceCode: true },
  });
  if (recentDuplicate) {
    return { leadId: recentDuplicate.id, referenceCode: recentDuplicate.referenceCode, deduplicated: true };
  }

  const referenceCode = generateReferenceCode();
  const lead = await prisma.$transaction(async (tx) => {
    const created = await tx.lead.create({
      data: {
        referenceCode,
        name: payload.name,
        email: payload.email.toLowerCase(),
        company: payload.company,
        country: payload.country,
        service: payload.service,
        systems: payload.systems,
        message: payload.message,
        phone: payload.phone,
        sourcePage: payload.sourcePage,
        utmSource: payload.utm.source,
        utmMedium: payload.utm.medium,
        utmCampaign: payload.utm.campaign,
        consentAt: new Date(payload.consentAt),
        consentTextVersion: payload.consentTextVersion,
        ipHash,
        emailSyncStatus: "PENDING",
        hubspotSyncStatus: "PENDING",
      },
      select: { id: true, referenceCode: true },
    });

    await tx.leadOutboxJob.createMany({
      data: [
        { leadId: created.id, channel: "RESEND_INTERNAL", idempotencyKey: `enquiry:${created.id}:RESEND_INTERNAL:v1`, status: "PENDING" },
        { leadId: created.id, channel: "TWENTY_CRM_SYNC", idempotencyKey: `enquiry:${created.id}:TWENTY_CRM_SYNC:v1`, status: "PENDING" },
        { leadId: created.id, channel: "META_CAPI", idempotencyKey: `enquiry:${created.id}:META_CAPI:v1`, status: "PENDING" },
      ],
    });

    return created;
  });

  return { leadId: lead.id, referenceCode: lead.referenceCode };
}

export async function dispatchOutboxJob(
  leadId: string,
  channel: OutboxChannel,
  triggeredBy: "AUTOMATIC" | "MANUAL_RETRY" | "WORKER_CRON",
  triggeredByUserId?: string,
): Promise<{ status: OutboxStatus; httpStatus: number | null; errorSummary: string | null; locked?: boolean; alreadySucceeded?: boolean }> {
  const existing = await prisma.leadOutboxJob.findUnique({
    where: { leadId_channel: { leadId, channel } },
    include: { lead: true },
  });
  if (!existing) return { status: "FAILED", httpStatus: null, errorSummary: "Outbox job not found" };

  if (existing.status === "SUCCEEDED") {
    return { status: "SUCCEEDED", httpStatus: 200, errorSummary: null, alreadySucceeded: true };
  }

  if (triggeredBy !== "MANUAL_RETRY" && existing.attemptCount >= existing.maxAttempts) {
    return { status: "DEAD_LETTER", httpStatus: null, errorSummary: existing.lastError || "Max attempts reached" };
  }

  const now = new Date();
  const staleCutoff = new Date(now.getTime() - STALE_PROCESSING_MS);
  const attemptNumber = existing.attemptCount + 1;

  const allowedStatuses: OutboxStatus[] =
    triggeredBy === "MANUAL_RETRY" ? ["PENDING", "FAILED", "SKIPPED", "DEAD_LETTER"] : ["PENDING", "FAILED", "SKIPPED"];

  const claimed = await prisma.leadOutboxJob.updateMany({
    where: {
      id: existing.id,
      OR: [
        { status: { in: allowedStatuses } },
        { status: "PROCESSING", lockedAt: { lt: staleCutoff }, attemptCount: { lt: existing.maxAttempts } },
      ],
    },
    data: { status: "PROCESSING", lockedAt: now, lastAttemptAt: now, attemptCount: attemptNumber },
  });

  if (claimed.count === 0) {
    return { status: existing.status, httpStatus: null, errorSummary: "Job already in progress", locked: true };
  }

  const start = Date.now();
  let succeeded = false;
  let skipped = false;
  let httpStatus: number | null = null;
  let providerMessageId: string | null = existing.providerMessageId;
  let errorSummary: string | null = null;
  let retryable = true;
  let twentyIds: { personId?: string | null; companyId?: string | null; opportunityId?: string | null } | null = null;

  if (channel === "RESEND_INTERNAL") {
    const production = process.env.SITE_ENV === "production";
    if (!production && process.env.LEAD_SINK === "console") {
      succeeded = true;
      httpStatus = 200;
      providerMessageId = "console-test";
    } else {
      const cfg = await getResendConfig();
      if (!cfg) {
        skipped = true;
        errorSummary = "Resend not configured";
      } else {
        try {
          const res = await fetch(cfg.url, {
            method: "POST",
            headers: { Authorization: `Bearer ${cfg.key}`, "Content-Type": "application/json", "Idempotency-Key": existing.idempotencyKey },
            body: JSON.stringify(
              emailFor(
                {
                  name: existing.lead.name,
                  email: existing.lead.email,
                  company: existing.lead.company,
                  country: existing.lead.country,
                  service: existing.lead.service,
                  systems: existing.lead.systems,
                  message: existing.lead.message,
                  phone: existing.lead.phone,
                  consentAt: existing.lead.consentAt.toISOString(),
                  consentTextVersion: existing.lead.consentTextVersion,
                  sourcePage: existing.lead.sourcePage,
                  utm: { source: existing.lead.utmSource, medium: existing.lead.utmMedium, campaign: existing.lead.utmCampaign },
                },
                cfg,
              ),
            ),
            signal: AbortSignal.timeout(8000),
            cache: "no-store",
          });
          httpStatus = res.status;
          if (res.ok) {
            succeeded = true;
            const parsed = (await res.json().catch(() => ({}))) as { id?: string };
            providerMessageId = parsed.id ?? providerMessageId;
          } else {
            errorSummary = `HTTP ${res.status}`;
            retryable = res.status === 429 || res.status >= 500;
          }
        } catch (err) {
          errorSummary = err instanceof Error ? err.name : "network error";
          retryable = true;
        }
      }
    }
  } else if (channel === "TWENTY_CRM_SYNC") {
    const runtime = await getTwentyRuntimeConfig();
    if (!runtime.enabled) {
      skipped = true;
      errorSummary = "Twenty CRM disabled (TWENTY_ENABLED=false)";
    } else {
      const marker = existing.providerMessageId ?? "";
      const existingIds = {
        personId: marker.match(/person:([A-Za-z0-9_-]+)/)?.[1] ?? existing.lead.hubspotContactId ?? null,
        companyId: marker.match(/company:([A-Za-z0-9_-]+)/)?.[1] ?? null,
        opportunityId: marker.match(/opp:([A-Za-z0-9_-]+)/)?.[1] ?? existing.lead.hubspotDealId ?? null,
      };

      const syncRes = await syncEnquiryToTwentyCrm(
        {
          leadId: existing.lead.id,
          referenceCode: existing.lead.referenceCode,
          idempotencyKey: existing.idempotencyKey,
          name: existing.lead.name,
          email: existing.lead.email,
          company: existing.lead.company,
          country: existing.lead.country,
          service: existing.lead.service,
          systems: existing.lead.systems,
          message: existing.lead.message,
          phone: existing.lead.phone,
          consentAt: existing.lead.consentAt.toISOString(),
          consentTextVersion: existing.lead.consentTextVersion,
          sourcePage: existing.lead.sourcePage,
          utm: { source: existing.lead.utmSource, medium: existing.lead.utmMedium, campaign: existing.lead.utmCampaign },
        },
        {
          opportunityStage: runtime.opportunityStage,
          existingIds,
          onPartialProgress: async (ids) => {
            const nextMarker = formatMarker(ids);
            if (!nextMarker) return;
            await prisma.$transaction([
              prisma.leadOutboxJob.update({ where: { id: existing.id }, data: { providerMessageId: nextMarker } }),
              prisma.lead.update({
                where: { id: leadId },
                data: {
                  ...(ids.personId ? { hubspotContactId: ids.personId } : {}),
                  ...(ids.opportunityId ? { hubspotDealId: ids.opportunityId } : {}),
                },
              }),
            ]);
          },
        },
      );

      httpStatus = syncRes.httpStatus;
      if (syncRes.ok) {
        succeeded = true;
        twentyIds = { personId: syncRes.personId, companyId: syncRes.companyId, opportunityId: syncRes.opportunityId };
        providerMessageId = formatMarker(twentyIds) ?? providerMessageId;
      } else {
        errorSummary = syncRes.errorSummary;
        retryable = syncRes.retryable;
        if (syncRes.partialIds) {
          twentyIds = syncRes.partialIds;
          providerMessageId = formatMarker(syncRes.partialIds) ?? providerMessageId;
        }
      }
    }
  } else if (channel === "META_CAPI") {
    const pixelId = process.env.META_PIXEL_ID?.trim();
    const accessToken = process.env.META_CAPI_ACCESS_TOKEN?.trim();
    const graphVersion = process.env.META_CAPI_GRAPH_VERSION?.trim() || "v27.0";
    const testEventCode = process.env.META_CAPI_TEST_EVENT_CODE?.trim();

    if (!pixelId || !accessToken) {
      skipped = true;
      errorSummary = "Meta CAPI not configured (missing META_PIXEL_ID or META_CAPI_ACCESS_TOKEN)";
    } else {
      try {
        const userData: Record<string, string[]> = {
          em: [sha256(existing.lead.email)],
        };
        if (existing.lead.phone) {
          const digitsOnly = existing.lead.phone.replace(/\D/g, "");
          if (digitsOnly) userData.ph = [sha256(digitsOnly)];
        }

        const payload: Record<string, unknown> = {
          data: [
            {
              event_name: "Lead",
              event_time: Math.floor(existing.lead.createdAt.getTime() / 1000),
              action_source: "website",
              event_id: existing.lead.referenceCode, // matches browser event_id once wired
              event_source_url: existing.lead.sourcePage
                ? `https://www.hyphentechsolution.com${existing.lead.sourcePage}`
                : "https://www.hyphentechsolution.com/contact",
              user_data: userData,
            },
          ],
        };
        if (testEventCode) payload.test_event_code = testEventCode;

        const res = await fetch(`https://graph.facebook.com/${graphVersion}/${pixelId}/events`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(8000),
          cache: "no-store",
        });

        httpStatus = res.status;
        if (res.ok) {
          succeeded = true;
          const parsed = (await res.json().catch(() => ({}))) as { fbtrace_id?: string };
          providerMessageId = parsed.fbtrace_id ?? providerMessageId;
        } else {
          errorSummary = `HTTP ${res.status}`;
          retryable = res.status === 429 || res.status >= 500;
        }
      } catch (err) {
        errorSummary = err instanceof Error ? err.name : "network error";
        retryable = true;
      }
    }

  } else {
    skipped = true;
    errorSummary = "HubSpot intentionally not implemented";
  }

  const durationMs = Date.now() - start;
  const finalStatus: OutboxStatus = skipped
    ? "SKIPPED"
    : succeeded
      ? "SUCCEEDED"
      : !retryable || attemptNumber >= existing.maxAttempts
        ? "DEAD_LETTER"
        : "FAILED";

  await prisma.$transaction(async (tx) => {
    await tx.leadDeliveryAttempt.create({
      data: {
        leadId,
        jobId: existing.id,
        channel,
        attemptNumber,
        triggeredBy,
        triggeredByUserId: triggeredByUserId ?? null,
        succeeded,
        httpStatus,
        providerMessageId,
        errorSummary,
        durationMs,
      },
    });
    await tx.leadOutboxJob.update({
      where: { id: existing.id },
      data: {
        status: finalStatus,
        lockedAt: null,
        completedAt: succeeded ? new Date() : existing.completedAt,
        nextRetryAt: finalStatus === "FAILED" ? computeBackoffWithJitter(attemptNumber) : existing.nextRetryAt,
        providerMessageId,
        lastError: errorSummary,
      },
    });
    await tx.lead.update({
      where: { id: leadId },
      data:
        channel === "RESEND_INTERNAL"
          ? { emailSyncStatus: finalStatus }
          : channel === "TWENTY_CRM_SYNC"
            ? {
              hubspotSyncStatus: finalStatus,
              ...(twentyIds?.personId ? { hubspotContactId: twentyIds.personId } : {}),
              ...(twentyIds?.opportunityId ? { hubspotDealId: twentyIds.opportunityId } : {}),
            }
            : {},
    });
  });

  return { status: finalStatus, httpStatus, errorSummary };
}

export async function processDueOutboxJobs(limit = 20): Promise<{ processed: number; recoveredStale: number }> {
  const now = new Date();
  const staleCutoff = new Date(now.getTime() - STALE_PROCESSING_MS);
  const twentyRuntime = await getTwentyRuntimeConfig();

  // Only reset stale PROCESSING jobs that still have attempts remaining (F6).
  const staleReset = await prisma.leadOutboxJob.updateMany({
    where: {
      status: "PROCESSING",
      lockedAt: { lt: staleCutoff },
    },
    data: { status: "FAILED", lockedAt: null, nextRetryAt: now, lastError: "Recovered stale PROCESSING lock" },
  });

  const jobs = await prisma.leadOutboxJob.findMany({
    where: {
      OR: [
        { status: { in: ["PENDING", "FAILED"] }, nextRetryAt: { lte: now } },
        ...(twentyRuntime.enabled ? [{ channel: "TWENTY_CRM_SYNC" as OutboxChannel, status: "SKIPPED" as OutboxStatus }] : []),
      ],
    },
    orderBy: { nextRetryAt: "asc" },
    take: limit,
    select: { leadId: true, channel: true },
  });

  for (const job of jobs) {
    await dispatchOutboxJob(job.leadId, job.channel, "WORKER_CRON");
  }
  return { processed: jobs.length, recoveredStale: staleReset.count };
}
