# Security & Secrets Architecture

## Ownership & Seed Protection (`updatedById`)
- `ServiceCatalogItem`, `PlatformCatalogItem`, `ErpSector`, `ErpModule`, `ServiceCategory`, `HomeCard`, `IndustryWorkflow`, `FaqItem`, `NavigationItem`, `SeoMetadata`, and `SiteSetting` store `updatedById` as a plain nullable `TEXT` column **without** `onDelete: SetNull`, so deactivating or removing a user can never reset the marker to `NULL`.
- `ContentEntry.updatedById` uses a foreign key with `onDelete: Restrict`.
- `AuditLog.actorId`, `ApprovalHistory.actorId`, `User.invitedById`, and `UserInvite.invitedById` use `onDelete: Restrict` and capture immutable `actorEmailSnapshot`/`actorNameSnapshot` strings.
- Users are strictly soft-deleted (`isActive = false`, `deletedAt = now()`, `deletedById = session.user.id`, immediate revocation of all sessions).
- Zod mutation schemas use `.strip()` to remove any client-supplied `updatedById`, `createdById`, `decisionSource`, `decidedById`, or `actorId`. Every Server Action and Route Handler injects `session.user.id` server-side.

## Authentication, MFA & Authorization Boundaries
- **Argon2id** (`64 MiB`, `t=3`, `p=1`) password hashing.
- **Database-backed opaque sessions** (32-byte random cookie, SHA-256 hashed in DB, `HttpOnly`, `SameSite=Lax`, `Secure` in production, 8h idle / 7d absolute lifetime).
- **Mandatory TOTP 2FA** for `SUPER_ADMIN` and `ADMIN`: login issues `MFA_SETUP_ONLY` scope until TOTP enrollment succeeds, then rotates the session to `FULL`.
- **CSRF + Origin check** on every state-changing `/api/admin/*` route (`Origin`/`Referer` host match + `X-CSRF-Token` double-submit verified with `timingSafeEqual`).
- **`src/proxy.ts` (Next.js 16)** is strictly for security/noindex headers, active redirects, and UX login redirects — NEVER relied upon as an authorization boundary. Every Admin page, Server Action, and API Route Handler independently calls `requirePageAuth()` or `requireApiAuth()`.
- **4-Role RBAC:**
  - `SUPER_ADMIN`: full access including users/roles, encrypted integration secrets, and connection tests.
  - `ADMIN`: content, publish/unpublish, business approvals, claims gate, SEO, redirects, leads/CRM/export, site settings, audit log read. **Cannot** manage users, edit integration secrets, or run integration tests.
  - `EDITOR`: content drafts, submit for review, media upload, SEO on own drafts only. **Cannot** publish, approve business capabilities, manage redirects, view leads, or touch users/settings.
  - `SEO_MANAGER`: read CMS/catalog/media, edit SEO metadata & redirects. **Cannot** edit page body content, publish, approve capabilities, view leads, or touch users/settings.

## Secrets Handling
- Never commit `.env` or `.env.local`; keep `/etc/hyphen-web.env` at `root:hyphen` `0640`.
- `APP_ENCRYPTION_KEY` (32-byte key) encrypts `User.totpSecretEnc` and `SiteSetting.encryptedValue` using AES-256-GCM with `keyVersion` rotation (`APP_ENCRYPTION_KEYS_PREV`).
- Audit logs pass through `redactForAudit()`, stripping passwords, tokens, keys, cookies, and CSRF secrets.
- CSV export neutralizes formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`).
- Media upload performs magic-byte sniffing and rejects SVG/scriptable payloads.
