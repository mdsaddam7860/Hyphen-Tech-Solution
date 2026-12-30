import { fileURLToPath } from "node:url";
import { prisma } from "../src/server/db/prisma";

export type RecoverySummary = {
  dryRun: boolean;
  candidateJobs: number;
  migratedJobs: number;
  skippedConflicts: number;
  migratedAttempts: number;
};

/**
 * Safely recovers legacy LeadOutboxJob / LeadDeliveryAttempt rows where channel = META_CAPI
 * and providerMessageId carries Twenty CRM markers (`person:` / `opp:` / `company:`) or
 * lastError explicitly refers to Twenty CRM, without touching genuine Meta CAPI jobs.
 * Idempotent and safe to run once (does not delete records).
 */
export async function recoverLegacyTwentyOutbox(options: { dryRun?: boolean } = {}): Promise<RecoverySummary> {
  if (process.env.SITE_ENV === "production" && process.env.ALLOW_PROD_RECOVERY !== "1") {
    throw new Error("Refusing to run legacy outbox recovery in production without ALLOW_PROD_RECOVERY=1.");
  }

  const dryRun = Boolean(options.dryRun);
  const candidates = await prisma.leadOutboxJob.findMany({
    where: {
      channel: "META_CAPI",
      OR: [
        { providerMessageId: { contains: "person:" } },
        { providerMessageId: { contains: "opp:" } },
        { providerMessageId: { contains: "company:" } },
        { lastError: { contains: "Twenty CRM", mode: "insensitive" } },
      ],
    },
    select: { id: true, leadId: true, providerMessageId: true, lastError: true },
  });

  let migratedJobs = 0;
  let skippedConflicts = 0;
  let migratedAttempts = 0;

  for (const job of candidates) {
    const existingTarget = await prisma.leadOutboxJob.findUnique({
      where: { leadId_channel: { leadId: job.leadId, channel: "TWENTY_CRM_SYNC" } },
      select: { id: true },
    });
    if (existingTarget) {
      skippedConflicts++;
      continue;
    }

    if (!dryRun) {
      await prisma.$transaction(async (tx) => {
        await tx.leadOutboxJob.update({
          where: { id: job.id },
          data: { channel: "TWENTY_CRM_SYNC" },
        });
        const res = await tx.leadDeliveryAttempt.updateMany({
          where: { jobId: job.id, channel: "META_CAPI" },
          data: { channel: "TWENTY_CRM_SYNC" },
        });
        migratedAttempts += res.count;
      });
    }
    migratedJobs++;
  }

  return {
    dryRun,
    candidateJobs: candidates.length,
    migratedJobs,
    skippedConflicts,
    migratedAttempts,
  };
}

const isEntrypoint =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1] !== undefined &&
  fileURLToPath(import.meta.url) === process.argv[1];

if (isEntrypoint) {
  const dryRun = process.argv.includes("--dry-run");
  recoverLegacyTwentyOutbox({ dryRun })
    .then((summary) => {
      console.log(JSON.stringify(summary));
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
