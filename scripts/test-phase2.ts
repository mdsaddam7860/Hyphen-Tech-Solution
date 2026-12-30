import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import http from "node:http";
import { Prisma, PrismaClient } from "@prisma/client";
import { persistLeadWithOutbox } from "../src/server/leads/outbox";
import { serviceCatalogUpdateSchema } from "../src/server/validation/schemas";

const dbUrl = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
const migratorUrl = process.env.TEST_MIGRATION_DATABASE_URL || process.env.MIGRATION_DATABASE_URL || dbUrl;
if (!dbUrl || !migratorUrl) {
  console.error("Set TEST_DATABASE_URL (recommended) or DATABASE_URL before running npm run test:phase2.");
  process.exit(1);
}

const parsedDbName = (() => {
  try {
    return new URL(migratorUrl).pathname.replace(/^\//, "");
  } catch {
    return "";
  }
})();

if (!/(test|ci|scratch)/i.test(parsedDbName) && process.env.PHASE2_TEST_ALLOW_CURRENT_DB !== "1") {
  console.error(
    `Refusing to run test suite against non-test database "${parsedDbName}".\n` +
      `Recommended: create a dedicated test database (e.g. hyphen_web_test), migrate it, and set TEST_DATABASE_URL / TEST_MIGRATION_DATABASE_URL.\n` +
      `Override only on a disposable local dev DB with PHASE2_TEST_ALLOW_CURRENT_DB=1.`,
  );
  process.exit(1);
}

const runId = `${Date.now()}-${randomUUID().slice(0, 8)}`;
const childEnv: NodeJS.ProcessEnv = {
  ...process.env,
  DATABASE_URL: dbUrl,
  MIGRATION_DATABASE_URL: migratorUrl,
};

const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
const owner = new PrismaClient({ datasources: { db: { url: migratorUrl } } });

function runSeed() {
  execFileSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "prisma/seed.ts"], {
    stdio: "inherit",
    env: childEnv,
  });
  return JSON.parse(readFileSync("prisma/seed-manifest.report.json", "utf8")) as {
    counts: {
      tables: Record<string, number>;
      actions: { created: number; updated: number; unchanged: number; preservedOwnerDecision: number; preservedAdminEdit: number };
      approvalHistoryGenesisRowsCreated: number;
    };
    records: { table: string; naturalKey: string; action: string }[];
  };
}

function findAction(report: ReturnType<typeof runSeed>, table: string, naturalKey: string): string | undefined {
  return report.records.find((r) => r.table === table && r.naturalKey === naturalKey)?.action;
}

async function assertAppendOnly(table: "AuditLog" | "ApprovalHistory", id: string, updateSql: string, deleteSql: string) {
  await assert.rejects(
    () => owner.$executeRawUnsafe(updateSql),
    /append-only|55000/i,
    `${table} UPDATE trigger must reject mutation (ERRCODE 55000)`,
  );
  await assert.rejects(
    () => owner.$executeRawUnsafe(deleteSql),
    /append-only|55000/i,
    `${table} DELETE trigger must reject mutation (ERRCODE 55000)`,
  );
  await assert.rejects(
    () => owner.$executeRawUnsafe(`TRUNCATE "${table}"`),
    /append-only|55000/i,
    `${table} TRUNCATE trigger must reject mutation (ERRCODE 55000)`,
  );
  void id;
}

async function main() {
  console.log(`[test:phase2] runId=${runId} database="${parsedDbName}"`);

  // T-03: 29 app tables & 19 enums
  const [tblRow] = await owner.$queryRawUnsafe<{ tblCount: bigint }[]>(
    `SELECT count(*)::bigint AS "tblCount" FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' AND table_name <> '_prisma_migrations'`,
  );
  assert.equal(Number(tblRow?.tblCount ?? -1), 29, "Expected 29 app tables");

  const [enumRow] = await owner.$queryRawUnsafe<{ enumCount: bigint }[]>(
    `SELECT count(*)::bigint AS "enumCount" FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname='public' AND t.typtype='e'`,
  );
  assert.equal(Number(enumRow?.enumCount ?? -1), 19, "Expected 19 enum types");
  console.log("PASS T-03: 29 application tables and 19 enums present.");

  // T-04: Append-only triggers on AuditLog AND ApprovalHistory + User hard-delete RESTRICT
  const t04UserEmail = `t04-user-${runId}@test.local`;
  const t04User = await owner.user.create({
    data: {
      email: t04UserEmail,
      name: `T04 Probe ${runId}`,
      passwordHash: "$argon2id$stub-not-for-login",
      role: "EDITOR",
      isActive: false,
    },
  });

  const t04AuditId = `t04-audit-${runId}`;
  await owner.auditLog.create({
    data: {
      id: t04AuditId,
      actorId: t04User.id,
      actorRole: t04User.role,
      actorEmailSnapshot: t04User.email,
      actorNameSnapshot: t04User.name,
      action: "test.t04_probe",
      entityType: "System",
      targetLabel: runId,
    },
  });
  await assertAppendOnly(
    "AuditLog",
    t04AuditId,
    `UPDATE "AuditLog" SET "action"='tampered' WHERE "id"='${t04AuditId}'`,
    `DELETE FROM "AuditLog" WHERE "id"='${t04AuditId}'`,
  );

  const t04AhId = `t04-ah-${runId}`;
  await owner.approvalHistory.create({
    data: {
      id: t04AhId,
      targetType: "SERVICE",
      targetKey: `t04-probe-${runId}`,
      newStateJson: { probe: runId },
      reason: "T-04 trigger verification",
      actorId: t04User.id,
      actorEmailSnapshot: t04User.email,
      actorNameSnapshot: t04User.name,
    },
  });
  await assertAppendOnly(
    "ApprovalHistory",
    t04AhId,
    `UPDATE "ApprovalHistory" SET "reason"='tampered' WHERE "id"='${t04AhId}'`,
    `DELETE FROM "ApprovalHistory" WHERE "id"='${t04AhId}'`,
  );

  await assert.rejects(
    () => owner.$executeRawUnsafe(`DELETE FROM "User" WHERE "id"='${t04User.id}'`),
    /23503|foreign key|restrict|violates/i,
    "Deleting a User referenced by AuditLog/ApprovalHistory must be rejected by ON DELETE RESTRICT",
  );

  await owner.user.update({ where: { id: t04User.id }, data: { deletedAt: new Date(), isActive: false } });
  const auditRow = await owner.auditLog.findUniqueOrThrow({ where: { id: t04AuditId } });
  assert.equal(auditRow.actorId, t04User.id);
  assert.equal(auditRow.actorEmailSnapshot, t04UserEmail);

  if (dbUrl !== migratorUrl) {
    for (const sql of [
      `UPDATE "AuditLog" SET "action"='x' WHERE "id"='${t04AuditId}'`,
      `DELETE FROM "AuditLog" WHERE "id"='${t04AuditId}'`,
      `TRUNCATE "AuditLog"`,
      `UPDATE "ApprovalHistory" SET "reason"='x' WHERE "id"='${t04AhId}'`,
      `DELETE FROM "ApprovalHistory" WHERE "id"='${t04AhId}'`,
      `TRUNCATE "ApprovalHistory"`,
      `DELETE FROM "User" WHERE "id"='${t04User.id}'`,
    ]) {
      await assert.rejects(() => prisma.$executeRawUnsafe(sql), /permission denied|42501|append-only|55000/i);
    }
    console.log("PASS T-04: Runtime role privileges revoked on AuditLog, ApprovalHistory, and User.");
  }
  console.log("PASS T-04: AuditLog & ApprovalHistory UPDATE/DELETE/TRUNCATE triggers + User RESTRICT verified (isolated runId).");

  // T-06: Clean seed counts & dynamic report
  const r1 = runSeed();
  assert.equal(r1.counts.tables.ServiceCategory, 4);
  assert.equal(r1.counts.tables.HomeCard, 6);
  assert.equal(r1.counts.tables.ServiceCatalogItem, 33);
  assert.equal(r1.counts.tables.ServiceApproval, 33);
  assert.equal(r1.counts.tables.PlatformCatalogItem, 10);
  assert.equal(r1.counts.tables.PlatformApproval, 10);
  assert.equal(r1.counts.tables.ErpSector, 3);
  assert.equal(r1.counts.tables.ErpModule, 12);
  assert.equal(r1.counts.tables.ErpModuleApproval, 12);
  assert.equal(r1.counts.tables.ClaimGate, 3);
  assert.equal(r1.counts.tables.ContentEntry, 53);
  assert.equal(r1.counts.tables.SeoMetadata, 53);
  assert.equal(r1.counts.tables.IndustryWorkflow, 6);
  assert.equal(r1.counts.tables.FaqItem, 5);
  assert.equal(r1.counts.tables.NavigationItem, 34);
  assert.equal(r1.counts.tables.SiteSetting, 11);
  console.log("PASS T-06: Seed baseline counts match manifest.");

  // T-05: NULL-safe CHECK constraints
  await assert.rejects(() => owner.$executeRawUnsafe(`UPDATE "ServiceApproval" SET "delivery"='PLANNED', "publicStatus"=NULL WHERE "serviceKey"='seo'`));
  await assert.rejects(() => owner.$executeRawUnsafe(`UPDATE "ServiceApproval" SET "delivery"='PLANNED', "publicStatus"='OFFERED' WHERE "serviceKey"='seo'`));
  await assert.rejects(() => owner.$executeRawUnsafe(`UPDATE "PlatformApproval" SET "delivery"='PLANNED', "publicStatus"=NULL WHERE "platformKey"='zapier'`));
  await assert.rejects(() => owner.$executeRawUnsafe(`UPDATE "ErpModuleApproval" SET "delivery"='PLANNED', "publicStatus"=NULL WHERE "moduleKey"='fees'`));
  await assert.rejects(() => owner.$executeRawUnsafe(`INSERT INTO "RedirectRule" ("id","sourcePath","destinationPath","statusCode","updatedAt") VALUES ('t05-loop-${runId}','/bad-${runId}','/bad-${runId}',301,now())`));
  await assert.rejects(() => owner.$executeRawUnsafe(`INSERT INTO "RedirectRule" ("id","sourcePath","destinationPath","statusCode","updatedAt") VALUES ('t05-410-${runId}','/gone-${runId}','/dest',410,now())`));
  await assert.rejects(() => owner.$executeRawUnsafe(`INSERT INTO "RedirectRule" ("id","sourcePath","destinationPath","statusCode","updatedAt") VALUES ('t05-noslash-${runId}','no-slash','/dest',301,now())`));
  await assert.rejects(() => owner.$executeRawUnsafe(`INSERT INTO "SiteSetting" ("key","isSecret","valueJson","encryptedValue","updatedAt") VALUES ('t05.bad.${runId}',true,'{}'::jsonb,'v1:a:b:c',now())`));
  console.log("PASS T-05: NULL-safe CHECK constraints enforced across approvals, RedirectRule, and SiteSetting.");

  // T-07: Idempotency + ALL 13 fixture protections + custom catalog item + sibling reconciliation + Zod strip
  const historyBefore = await prisma.approvalHistory.count();
  const r2 = runSeed();
  assert.equal(r2.counts.actions.created, 0);
  assert.equal(r2.counts.actions.updated, 0);
  assert.equal(r2.counts.approvalHistoryGenesisRowsCreated, 0);
  assert.equal(await prisma.approvalHistory.count(), historyBefore);

  const adminUser = await prisma.user.create({
    data: {
      email: `t07-owner-${runId}@test.local`,
      name: `T07 Admin ${runId}`,
      passwordHash: "$argon2id$stub-not-for-login",
      role: "SUPER_ADMIN",
    },
  });

  const stripped = serviceCatalogUpdateSchema.parse({ title: "Custom Title", updatedById: null, decisionSource: "ADMIN_UI" });
  assert.equal("updatedById" in stripped, false);
  assert.equal("decisionSource" in stripped, false);

  const customServiceId = `custom-admin-service-${runId}`;
  const aboutEntry = await prisma.contentEntry.findUniqueOrThrow({ where: { path: "/about" } });
  const aboutSeo = await prisma.seoMetadata.findUniqueOrThrow({ where: { entryId: aboutEntry.id } });
  const faq = await prisma.faqItem.findFirstOrThrow({ where: { scope: "HOME" } });
  const nav = await prisma.navigationItem.findFirstOrThrow({ where: { location: "HEADER_PRIMARY" } });
  const tagSetting = await prisma.siteSetting.findUniqueOrThrow({ where: { key: "site.tagline" } });

  const snapSvcAppr = await prisma.serviceApproval.findUniqueOrThrow({ where: { serviceKey: "ui-ux-design" } });
  const snapPlatAppr = await prisma.platformApproval.findUniqueOrThrow({ where: { platformKey: "n8n" } });
  const snapErpAppr = await prisma.erpModuleApproval.findUniqueOrThrow({ where: { moduleKey: "fees" } });
  const snapClaim = await prisma.claimGate.findUniqueOrThrow({ where: { key: "WORKING_TERMS" } });
  const snapSeoCat = await prisma.serviceCatalogItem.findUniqueOrThrow({ where: { id: "seo" } });
  const snapHsPlat = await prisma.platformCatalogItem.findUniqueOrThrow({ where: { id: "hubspot" } });
  const snapSchools = await prisma.erpSector.findUniqueOrThrow({ where: { id: "schools" } });
  const snapAtt = await prisma.erpModule.findUniqueOrThrow({ where: { id: "attendance" } });

  try {
    await owner.serviceApproval.update({ where: { serviceKey: "ui-ux-design" }, data: { decisionSource: "ADMIN_UI", evidence: `OWNER_KEEP_${runId}` } });
    await owner.platformApproval.update({ where: { platformKey: "n8n" }, data: { decisionSource: "ADMIN_UI", evidence: `OWNER_KEEP_${runId}` } });
    await owner.erpModuleApproval.update({ where: { moduleKey: "fees" }, data: { decisionSource: "ADMIN_UI", evidence: `OWNER_KEEP_${runId}` } });
    await owner.claimGate.update({ where: { key: "WORKING_TERMS" }, data: { decisionSource: "ADMIN_UI", evidenceNote: `OWNER_KEEP_${runId}` } });

    await owner.serviceCatalogItem.update({ where: { id: "seo" }, data: { title: `ADMIN_SEO_${runId}`, updatedById: adminUser.id } });
    await owner.platformCatalogItem.update({ where: { id: "hubspot" }, data: { name: `ADMIN_HS_${runId}`, updatedById: adminUser.id } });
    await owner.erpSector.update({ where: { id: "schools" }, data: { name: `ADMIN_SCHOOLS_${runId}`, updatedById: adminUser.id } });
    await owner.erpModule.update({ where: { id: "attendance" }, data: { title: `ADMIN_ATT_${runId}`, updatedById: adminUser.id } });
    await owner.contentEntry.update({ where: { id: aboutEntry.id }, data: { title: `ADMIN_ABOUT_${runId}`, updatedById: adminUser.id } });
    await owner.seoMetadata.update({ where: { entryId: aboutEntry.id }, data: { metaTitle: `ADMIN_META_${runId}`, updatedById: adminUser.id } });
    await owner.faqItem.update({ where: { id: faq.id }, data: { answer: `ADMIN_FAQ_${runId}`, updatedById: adminUser.id } });
    await owner.navigationItem.update({ where: { id: nav.id }, data: { label: `ADMIN_NAV_${runId}`, updatedById: adminUser.id } });
    await owner.siteSetting.update({ where: { key: "site.tagline" }, data: { valueJson: `ADMIN_TAG_${runId}`, updatedById: adminUser.id } });

    await owner.serviceCatalogItem.create({
      data: {
        id: customServiceId,
        categoryId: "integrate",
        pageSlug: "integration-engineering",
        title: "Custom Admin Service",
        navLabel: "Custom",
        summary: "Created via Admin",
        updatedById: adminUser.id,
      },
    });

    await owner.serviceCatalogItem.update({ where: { id: "local-seo" }, data: { title: `DRIFTED_${runId}`, updatedById: null } });
    const localSeoApprovalBefore = await prisma.serviceApproval.findUniqueOrThrow({ where: { serviceKey: "local-seo" } });

    const r3 = runSeed();
    assert.equal(r3.counts.approvalHistoryGenesisRowsCreated, 0);

    assert.equal(findAction(r3, "ServiceApproval", "ui-ux-design"), "preserved_owner_decision");
    assert.equal(findAction(r3, "PlatformApproval", "n8n"), "preserved_owner_decision");
    assert.equal(findAction(r3, "ErpModuleApproval", "fees"), "preserved_owner_decision");
    assert.equal(findAction(r3, "ClaimGate", "WORKING_TERMS"), "preserved_owner_decision");
    assert.equal(findAction(r3, "ServiceCatalogItem", "seo"), "preserved_admin_edit");
    assert.equal(findAction(r3, "PlatformCatalogItem", "hubspot"), "preserved_admin_edit");
    assert.equal(findAction(r3, "ErpSector", "schools"), "preserved_admin_edit");
    assert.equal(findAction(r3, "ErpModule", "attendance"), "preserved_admin_edit");
    assert.equal(findAction(r3, "ContentEntry", "/about"), "preserved_admin_edit");
    assert.equal(findAction(r3, "SeoMetadata", "/about"), "preserved_admin_edit");
    assert.equal(findAction(r3, "FaqItem", `HOME:${faq.question}`), "preserved_admin_edit");
    assert.equal(findAction(r3, "NavigationItem", `${nav.location}:${nav.href}`), "preserved_admin_edit");
    assert.equal(findAction(r3, "SiteSetting", "site.tagline"), "preserved_admin_edit");

    assert.equal((await prisma.serviceApproval.findUniqueOrThrow({ where: { serviceKey: "ui-ux-design" } })).evidence, `OWNER_KEEP_${runId}`);
    assert.equal((await prisma.serviceCatalogItem.findUniqueOrThrow({ where: { id: "seo" } })).title, `ADMIN_SEO_${runId}`);
    assert.equal((await prisma.platformCatalogItem.findUniqueOrThrow({ where: { id: "hubspot" } })).name, `ADMIN_HS_${runId}`);
    assert.equal((await prisma.erpSector.findUniqueOrThrow({ where: { id: "schools" } })).name, `ADMIN_SCHOOLS_${runId}`);
    assert.equal((await prisma.erpModule.findUniqueOrThrow({ where: { id: "attendance" } })).title, `ADMIN_ATT_${runId}`);
    assert.ok(await prisma.serviceCatalogItem.findUnique({ where: { id: customServiceId } }));
    assert.notEqual((await prisma.serviceCatalogItem.findUniqueOrThrow({ where: { id: "local-seo" } })).title, `DRIFTED_${runId}`);
    const localSeoApprovalAfter = await prisma.serviceApproval.findUniqueOrThrow({ where: { serviceKey: "local-seo" } });
    assert.equal(localSeoApprovalAfter.updatedAt.getTime(), localSeoApprovalBefore.updatedAt.getTime());
    console.log("PASS T-07: Full idempotency, 13-fixture protection, custom item preservation & sibling reconciliation verified.");
  } finally {
    await owner.serviceCatalogItem.deleteMany({ where: { id: customServiceId } }).catch(() => undefined);
    await owner.serviceApproval.update({ where: { serviceKey: "ui-ux-design" }, data: { decisionSource: snapSvcAppr.decisionSource, evidence: snapSvcAppr.evidence } }).catch(() => undefined);
    await owner.platformApproval.update({ where: { platformKey: "n8n" }, data: { decisionSource: snapPlatAppr.decisionSource, evidence: snapPlatAppr.evidence } }).catch(() => undefined);
    await owner.erpModuleApproval.update({ where: { moduleKey: "fees" }, data: { decisionSource: snapErpAppr.decisionSource, evidence: snapErpAppr.evidence } }).catch(() => undefined);
    await owner.claimGate.update({ where: { key: "WORKING_TERMS" }, data: { decisionSource: snapClaim.decisionSource, evidenceNote: snapClaim.evidenceNote } }).catch(() => undefined);
    await owner.serviceCatalogItem.update({ where: { id: "seo" }, data: { title: snapSeoCat.title, updatedById: snapSeoCat.updatedById } }).catch(() => undefined);
    await owner.platformCatalogItem.update({ where: { id: "hubspot" }, data: { name: snapHsPlat.name, updatedById: snapHsPlat.updatedById } }).catch(() => undefined);
    await owner.erpSector.update({ where: { id: "schools" }, data: { name: snapSchools.name, updatedById: snapSchools.updatedById } }).catch(() => undefined);
    await owner.erpModule.update({ where: { id: "attendance" }, data: { title: snapAtt.title, updatedById: snapAtt.updatedById } }).catch(() => undefined);
    await owner.contentEntry.update({ where: { id: aboutEntry.id }, data: { title: aboutEntry.title, updatedById: aboutEntry.updatedById } }).catch(() => undefined);
    await owner.seoMetadata.update({ where: { entryId: aboutEntry.id }, data: { metaTitle: aboutSeo.metaTitle, updatedById: aboutSeo.updatedById } }).catch(() => undefined);
    await owner.faqItem.update({ where: { id: faq.id }, data: { answer: faq.answer, updatedById: faq.updatedById } }).catch(() => undefined);
    await owner.navigationItem.update({ where: { id: nav.id }, data: { label: nav.label, updatedById: nav.updatedById } }).catch(() => undefined);
    await owner.siteSetting.update({ where: { key: "site.tagline" }, data: { valueJson: tagSetting.valueJson === null ? Prisma.DbNull : (tagSetting.valueJson as Prisma.InputJsonValue), updatedById: tagSetting.updatedById } }).catch(() => undefined);
    await owner.user.update({ where: { id: adminUser.id }, data: { isActive: false, deletedAt: new Date() } }).catch(() => undefined);
  }

  // T-12: Mocked Resend 503 durable outbox persistence
  const mockServer = http.createServer((_req, res) => {
    res.writeHead(503, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ message: "Simulated outage" }));
  });
  await new Promise<void>((resolve) => mockServer.listen(0, "127.0.0.1", resolve));
  const port = (mockServer.address() as { port: number }).port;
  process.env.SITE_ENV = "development";
  process.env.RESEND_API_URL = `http://127.0.0.1:${port}/emails`;
  process.env.RESEND_API_KEY = "test-key";
  process.env.ENQUIRY_TO = "to@test.local";
  process.env.ENQUIRY_FROM = "from@test.local";
  try {
    const persisted = await persistLeadWithOutbox({
      name: `Outbox Tester ${runId}`,
      email: `tester-${runId}@example.com`,
      company: "Test Co",
      country: "India",
      service: "api-integration",
      systems: ["HubSpot"],
      message: "Testing durable outbox behavior.",
      phone: "",
      consentAt: new Date().toISOString(),
      consentTextVersion: "2026-12-29",
      sourcePage: "/contact",
      utm: { source: "test", medium: "auto", campaign: runId },
    }, "127.0.0.1");
    const saved = await prisma.lead.findUniqueOrThrow({ where: { id: persisted.leadId }, include: { outboxJobs: true, deliveryAttempts: true } });
    assert.equal(saved.emailSyncStatus, "FAILED");
    assert.ok(saved.deliveryAttempts.some((a) => a.channel === "RESEND_INTERNAL" && a.httpStatus === 503));
    await owner.lead.delete({ where: { id: persisted.leadId } }).catch(() => undefined);
    console.log("PASS T-12: Durable Lead + Outbox + 503 retry attempt persisted cleanly.");
  } finally {
    mockServer.close();
  }
}

main()
  .catch((err) => { console.error("FAIL:", err); process.exitCode = 1; })
  .finally(async () => { await prisma.$disconnect(); await owner.$disconnect(); });
