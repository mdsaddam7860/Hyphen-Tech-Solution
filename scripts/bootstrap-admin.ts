import { PrismaClient } from "@prisma/client";
import { hashPassword, validatePasswordStrength } from "../src/server/security/password";

async function main() {
  const email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const name = process.env.ADMIN_BOOTSTRAP_NAME?.trim();
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;

  if (!email || !name || !password) {
    console.error("Set ADMIN_BOOTSTRAP_EMAIL, ADMIN_BOOTSTRAP_NAME, and ADMIN_BOOTSTRAP_PASSWORD in environment (never commit).");
    process.exit(1);
  }
  const pwCheck = validatePasswordStrength(password);
  if (!pwCheck.ok) {
    console.error(`Weak password rejected: ${pwCheck.reason}`);
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      console.error(`Refused: user ${email} already exists.`);
      process.exit(1);
    }
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        role: "SUPER_ADMIN",
        isActive: true,
        totpEnabled: false, // Mandatory TOTP setup is enforced on first sign-in!
      },
      select: { id: true, email: true, role: true },
    });
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorRole: user.role,
        actorEmailSnapshot: user.email,
        actorNameSnapshot: name,
        action: "admin.bootstrap_created",
        entityType: "User",
        entityId: user.id,
        targetLabel: user.email,
      },
    });
    console.log(`Super Admin created: ${user.email} (${user.role}). TOTP setup will be required on first sign-in.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("[bootstrap] failed:", err);
  process.exit(1);
});
