# Local Setup & Verification Guide (Phase 2)

## Prerequisites
- Node.js 22+ and npm
- PostgreSQL 15+ (local service or Docker container)
- Optional: `age` CLI for encrypted backups

## 1. Install Dependencies
```bash
npm ci
```

## 2. Configure Environment
```bash
cp .env.example .env.local
```
Generate strong local secrets (never commit `.env.local`):
```bash
node -e "console.log('APP_ENCRYPTION_KEY=' + require('crypto').randomBytes(32).toString('base64'))"
node -e "console.log('IP_HASH_SECRET=' + require('crypto').randomBytes(32).toString('base64'))"
```

## 3. Provision PostgreSQL Roles & Database
Run as PostgreSQL superuser against a new empty `hyphen_web` database (edit passwords out-of-band first):
```bash
createdb hyphen_web
psql postgresql://postgres@localhost:5432/hyphen_web -f deploy/db-roles.sql
```
Update `DATABASE_URL` (`hyphen_app`), `MIGRATION_DATABASE_URL` (`hyphen_migrator`), and `BACKUP_DATABASE_URL` (`hyphen_backup`) in `.env.local`.

## 4. Generate Prisma Client, Migrate & Harden Privileges
```bash
npm run db:generate
DATABASE_URL="$MIGRATION_DATABASE_URL" npm run db:migrate
psql "$MIGRATION_DATABASE_URL" -v ON_ERROR_STOP=1 -f deploy/harden-roles.sql
```

## 5. Seed Baseline Content & Approvals (Idempotent)
Uses the exact confirmed baseline from `src/content/approvals.ts`, `src/content/claims.ts`, and `src/content/registry.ts` (19 confirmed services, 5 confirmed platforms, 0 ERP modules, 3 unconfirmed claim gates):
```bash
npm run db:seed
# Inspect generated report:
cat prisma/seed-manifest.report.json
```

## 6. Bootstrap First Super Admin (No Default Credentials)
```bash
ADMIN_BOOTSTRAP_EMAIL="owner@hyphentechsolution.com" \
ADMIN_BOOTSTRAP_NAME="Md Saddam" \
ADMIN_BOOTSTRAP_PASSWORD="YourStrong!Unique#Password12" \
npm run admin:bootstrap
```
On first login at `http://localhost:3000/admin/login`, mandatory TOTP QR setup runs at `/admin/mfa-setup` before granting full Admin Console access.

## 7. Run Checks & Tests
```bash
# Static typecheck, lint & production build
npm run check

# Pure security/RBAC/crypto/TOTP/media unit tests
npm run test:security

# Live PostgreSQL integration tests (T-03..T-07 + T-12)
npm run test:phase2

# File-vs-DB parity & leak scan (start file server on :3001 and db server on :3002)
FILE_BASE=http://127.0.0.1:3001 DB_BASE=http://127.0.0.1:3002 npm run test:parity

# Route & anchor crawl
BASE=http://127.0.0.1:3000 npm run check:routes
```

## 8. External Integrations Requiring Credentials (Optional in Local Dev)
- **Resend:** `RESEND_API_KEY`, `ENQUIRY_TO`, `ENQUIRY_FROM` (leave empty or set `LEAD_SINK=console` locally when `SITE_ENV=development`).
- **HubSpot CRM:** `HUBSPOT_PRIVATE_APP_TOKEN` (Private App scoped to CRM contacts read/write).
- **S3-compatible Media Storage:** `MEDIA_STORAGE_PROVIDER=s3` + `MEDIA_S3_ENDPOINT`, `MEDIA_S3_REGION`, `MEDIA_S3_BUCKET`, `MEDIA_S3_ACCESS_KEY_ID`, `MEDIA_S3_SECRET_ACCESS_KEY`, `MEDIA_S3_PUBLIC_BASE_URL` (local filesystem `./data/uploads` works with zero credentials).
- **Analytics / CAPI (Phase 8 placeholders):** `GA4_MEASUREMENT_ID`, `GTM_CONTAINER_ID`, `META_PIXEL_ID`, `META_CAPI_ACCESS_TOKEN`.


## 9. Switch Public Site to Live Database Content (`CONTENT_SOURCE=db`)
To see Admin Panel CMS, SEO, Navigation, FAQ, Approval, and Settings edits immediately on the public site:
```env
CONTENT_SOURCE=db
```
Restart `npm run dev` (or `next start`) after changing `.env.local`. Set `CONTENT_SOURCE=file` anytime to fall back to static TypeScript modules without rebuilding.
Optional cross-request cache TTL: `CONTENT_CACHE_TTL_MS=0` (default = always fresh per request, deduplicated via React `cache()`).

## 10. Dedicated Test Database for `npm run test:phase2`
Create an isolated test database so repeated runs never interfere with your dev DB:
```bash
createdb hyphen_web_test
psql postgresql://postgres@localhost:5432/hyphen_web_test -f deploy/db-roles.sql
DATABASE_URL="postgresql://hyphen_migrator:YOUR_PW@localhost:5432/hyphen_web_test?schema=public" npm run db:migrate
psql "postgresql://hyphen_migrator:YOUR_PW@localhost:5432/hyphen_web_test?schema=public" -v ON_ERROR_STOP=1 -f deploy/harden-roles.sql

TEST_DATABASE_URL="postgresql://hyphen_app:YOUR_PW@localhost:5432/hyphen_web_test?schema=public" \
TEST_MIGRATION_DATABASE_URL="postgresql://hyphen_migrator:YOUR_PW@localhost:5432/hyphen_web_test?schema=public" \
npm run test:phase2
```
