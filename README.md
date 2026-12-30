# Hyphen Tech Solution — Website & Centralized Admin Platform (Phase 2)

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, PostgreSQL, and Prisma.

## Key Capabilities Added in Phase 2
- **Preserved Public Site** (`src/app/(site)/**`): exact existing layout, assets, URLs, SEO foundations, and approval-driven publishing (`CONTENT_SOURCE=file` remains the default safe fallback until DB parity passes).
- **Separated Business Governance & CMS Workflow**: `ServiceApproval`, `PlatformApproval`, `ErpModuleApproval`, `ClaimGate`, and append-only `ApprovalHistory` are strictly decoupled from `ContentEntry.workflowStatus`.
- **Unified Admin Console** (`/admin/**`): Dashboard, CMS (all content types + FAQs + 6-block editor + revisions), Approvals Console, Navigation & Footer, Media Library, SEO Manager & Redirects, Leads & CRM (with durable Resend/HubSpot outbox + retry + CSV export), Users & Roles, Site Settings, Encrypted Integrations Setup, and Immutable Audit Log.
- **Security**: Argon2id, opaque DB-backed sessions with rotation/revocation, mandatory TOTP MFA for `SUPER_ADMIN` & `ADMIN`, 4-role RBAC enforced inside every Server Action & API handler, CSRF/Origin validation, AES-256-GCM secret encryption, `src/proxy.ts` (Next.js 16), PostgreSQL role separation (`hyphen_migrator` / `hyphen_app` / `hyphen_backup`), and append-only triggers.

## Quick Start
See [`docs/SETUP-LOCAL.md`](docs/SETUP-LOCAL.md), [`docs/migration-and-rollback.md`](docs/migration-and-rollback.md), [`docs/security-and-secrets.md`](docs/security-and-secrets.md), and [`docs/test-report.md`](docs/test-report.md).

**Safety Reminder:** Nothing has been deployed, published, or changed in DNS/hosting. No real credentials or default passwords are included.
