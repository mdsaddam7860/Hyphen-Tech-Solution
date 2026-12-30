import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { hasPermission, requiresMandatoryMfa } from "../src/server/auth/permissions";
import { decryptSecret, encryptSecret, hmacIpHash } from "../src/server/security/crypto";
import { hashPassword, validatePasswordStrength, verifyPassword } from "../src/server/security/password";
import { consumeBackupCode, generateBackupCodes, generateTotpCode, generateTotpSecret, verifyTotpCode } from "../src/server/security/totp";
import { detectRedirectCycle } from "../src/server/seo/redirect-resolver";
import { LocalFsMediaAdapter, validateMediaUpload } from "../src/server/media/adapter";
import { redirectSchema, serviceCatalogUpdateSchema, stripProtectedFields } from "../src/server/validation/schemas";
import { isBusinessApproved, isEntryPubliclyLive } from "../src/server/governance/publication-gate";

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed++;
  console.log(`PASS: ${name}`);
}

async function main() {
  process.env.APP_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  process.env.APP_ENCRYPTION_KEY_VERSION = "1";

  await test("Argon2id hash & verify", async () => {
    const h = await hashPassword("Str0ng!Hyphen#2026");
    assert.ok(h.startsWith("$argon2id$"));
    assert.equal(await verifyPassword(h, "Str0ng!Hyphen#2026"), true);
    assert.equal(await verifyPassword(h, "wrong-password"), false);
    assert.equal(validatePasswordStrength("short").ok, false);
  });

  await test("AES-256-GCM roundtrip & tamper detection", () => {
    const { payload, keyVersion } = encryptSecret("hubspot-test-token");
    assert.equal(keyVersion, 1);
    assert.equal(decryptSecret(payload), "hubspot-test-token");
    const tampered = payload.slice(0, -2) + (payload.endsWith("AA") ? "BB" : "AA");
    assert.throws(() => decryptSecret(tampered));
  });

  await test("TOTP RFC 6238 & backup code single-use", () => {
    const secret = generateTotpSecret();
    const now = Date.now();
    const code = generateTotpCode(secret, now);
    assert.equal(verifyTotpCode(secret, code, now), true);
    assert.equal(verifyTotpCode(secret, "000000", now + 600_000), false);
    const { plain, hashes } = generateBackupCodes(4);
    const consumed = consumeBackupCode(plain[0]!, hashes);
    assert.equal(consumed.matched, true);
    assert.equal(consumed.remainingHashes.length, 3);
    assert.equal(consumeBackupCode(plain[0]!, consumed.remainingHashes).matched, false);
  });

  await test("4-role RBAC permission matrix & mandatory MFA", () => {
    assert.equal(requiresMandatoryMfa("SUPER_ADMIN"), true);
    assert.equal(requiresMandatoryMfa("ADMIN"), true);
    assert.equal(requiresMandatoryMfa("EDITOR"), false);
    assert.equal(requiresMandatoryMfa("SEO_MANAGER"), false);

    assert.equal(hasPermission("SEO_MANAGER", "seo:write"), true);
    assert.equal(hasPermission("SEO_MANAGER", "cms:write_draft"), false);
    assert.equal(hasPermission("SEO_MANAGER", "approvals:write"), false);
    assert.equal(hasPermission("SEO_MANAGER", "cms:publish"), false);
    assert.equal(hasPermission("SEO_MANAGER", "leads:read"), false);

    assert.equal(hasPermission("EDITOR", "cms:write_draft"), true);
    assert.equal(hasPermission("EDITOR", "cms:publish"), false);
    assert.equal(hasPermission("EDITOR", "approvals:write"), false);
    assert.equal(hasPermission("EDITOR", "redirects:write"), false);

    assert.equal(hasPermission("ADMIN", "approvals:write"), true);
    assert.equal(hasPermission("ADMIN", "users:manage"), false);
    assert.equal(hasPermission("ADMIN", "settings:write_secrets"), false);
    assert.equal(hasPermission("ADMIN", "integrations:test"), false);

    assert.equal(hasPermission("SUPER_ADMIN", "users:manage"), true);
    assert.equal(hasPermission("SUPER_ADMIN", "settings:write_secrets"), true);
  });

  await test("Zod strips client-supplied updatedById & governance fields", () => {
    const parsed = serviceCatalogUpdateSchema.parse({ title: "Updated", updatedById: "spoofed-id", decisionSource: "ADMIN_UI" });
    assert.equal("updatedById" in parsed, false);
    assert.equal("decisionSource" in parsed, false);
    const cleaned = stripProtectedFields({ title: "X", updatedById: "evil", decisionSource: "ADMIN_UI" });
    assert.equal("updatedById" in cleaned, false);
  });

  await test("Redirect schema & cycle detection", () => {
    assert.equal(redirectSchema.safeParse({ sourcePath: "/a", destinationPath: "/a", statusCode: 301 }).success, false);
    assert.equal(redirectSchema.safeParse({ sourcePath: "/gone", destinationPath: "/x", statusCode: 410 }).success, false);
    assert.equal(redirectSchema.safeParse({ sourcePath: "/gone", destinationPath: null, statusCode: 410 }).success, true);
    assert.equal(detectRedirectCycle("/a", "/b", [{ sourcePath: "/b", destinationPath: "/a", isActive: true }]), true);
    assert.equal(detectRedirectCycle("/a", "/b", [{ sourcePath: "/b", destinationPath: "/c", isActive: true }]), false);
  });

  await test("PublicationGate decoupled two-gate checks", () => {
    assert.equal(isBusinessApproved({ publish: "YES", publicStatus: "OFFERED", delivery: "PLANNED", evidence: "x", wordingApproved: true, finalApproval: true }), false);
    assert.equal(isBusinessApproved({ publish: "YES", publicStatus: "IN_DEVELOPMENT", delivery: "PLANNED", evidence: "x", wordingApproved: true, finalApproval: true }), true);
    assert.equal(
      isEntryPubliclyLive({
        kind: "LEGAL", path: "/privacy-policy", slug: "privacy-policy", workflowStatus: "PUBLISHED", deletedAt: null,
        blocksJson: [{ type: "text", heading: "x", body: ["[CONFIRM: address]"] }],
        requiredClaimKey: null, requiredPlatformKeys: [], visiblePlatformKeys: new Set(), confirmedClaims: new Map(), liveServiceSlugs: new Set(), liveIntegrationCount: 0,
      }),
      false,
    );
  });

  await test("Media magic-byte validation & LocalFsMediaAdapter", async () => {
    const tmp = mkdtempSync(path.join(os.tmpdir(), "hyphen-media-"));
    try {
      const pngBytes = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
      const svgFake = Buffer.from("<svg onload=alert(1)></svg>", "utf8");
      assert.equal(validateMediaUpload(svgFake, "image/svg+xml", 1024 * 1024).ok, false);
      assert.equal(validateMediaUpload(pngBytes, "image/png", 1024 * 1024).ok, true);
      const adapter = new LocalFsMediaAdapter(tmp);
      const stored = await adapter.put({ filename: "test.png", mimeType: "image/png", buffer: pngBytes });
      const fetched = await adapter.get(stored.storageKey);
      assert.equal(Buffer.compare(fetched.buffer, pngBytes), 0);
      await adapter.delete(stored.storageKey);
      assert.ok(hmacIpHash("127.0.0.1").length === 32);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  console.log(`\n${passed} security/unit tests PASSED.`);
}

main().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
