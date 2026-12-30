# Phase 3 — Twenty CRM Integration

## Architecture & Data Flow
1. Visitor submits `/contact` (`submitEnquiry` in `src/app/(site)/contact/actions.ts`).
2. Existing validation, honeypot/timer spam check, and persistent PostgreSQL rate limit run.
3. `persistLeadWithOutbox()` writes `Lead` and `LeadOutboxJob` rows in one PostgreSQL transaction; CRM outages never block or drop enquiries.
4. `dispatchOutboxJob()` dispatches `RESEND_INTERNAL` and the Twenty CRM outbox job via `src/server/leads/twenty-crm.ts`.
5. No duplicate `Lead` or `AuditLog` models were added; no direct PostgreSQL connection to Twenty CRM is used.

## Environment Variables (Server-Only)
- `TWENTY_BASE_URL=http://localhost:3001`
- `TWENTY_API_KEY=<server-only bearer token; never expose to browser>`
- `TWENTY_ENABLED=true` (when activated; keep `false` for dry/disabled runs)
- `TWENTY_OPPORTUNITY_STAGE=NEW` (optional override matching your workspace pipeline stage)

## Required Twenty CRM Permissions & Schema Verification
- REST API Bearer token with read/write access to **People**, **Companies**, and **Opportunities**.
- System objects such as `messageSuppression` and `campaignDelivery` are skipped.
- Verify `/rest/people`, `/rest/companies`, and `/rest/opportunities` in your local Twenty instance before live activation.

## Field Mapping & Idempotency
- **Person:** `name.firstName`, `name.lastName`, `emails.primaryEmail`, `phones.primaryPhoneNumber`, `companyId`
- **Company:** `name`, `domainName.primaryLinkUrl` (when provided)
- **Opportunity:** `name` (`<Company or Name> — <service> (<referenceCode>)`), `stage`, `companyId`, `pointOfContactId`
- Reuses existing Company by name, Person by email, and Opportunity by `referenceCode`, and persists `person:<id>;company:<id>;opp:<id>` markers on retries.

## Retry & Manual Controls
- Exponential backoff with `Retry-After` support on `429` and `5xx` / network errors up to `maxAttempts`; permanent `400`/`401`/`403` errors are not retried indefinitely.
- Admin Panel (`/admin/system/integrations` and `/admin/leads`) supports health probes and manual retries without exposing secrets.

## Enabling Safely
1. Set `TWENTY_BASE_URL=http://localhost:3001`, `TWENTY_API_KEY=<token>`, and `TWENTY_ENABLED=true` in `.env.local`.
2. Restart `npm run dev` (or `next start`).
3. Run `npm run typecheck` and `npm run test:twenty`.
4. Click **TWENTY CRM** under Connection health tests in `/admin/system/integrations` and confirm `CONNECTED`.
