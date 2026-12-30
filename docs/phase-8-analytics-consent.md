# Phase 8.3 — Analytics, Consent, Attribution & Durable Outbox

- **Clean install & lockfile:** Verify with `npm ci` and `npm audit` on a clean checkout.
- **Scheduler:** `deploy/hyphen-web-outbox.service` + `deploy/hyphen-web-outbox.timer` run `npm run worker:outbox` every 60s; protected `/api/worker/outbox` requires `Authorization: Bearer <OUTBOX_WORKER_TOKEN>`.
- **Email & CRM durability:** Both `RESEND_INTERNAL` and `TWENTY_CRM_SYNC` are persisted transactionally with `Lead` and processed independently without blocking form submission. Duplicate submissions within a 5-minute window for identical email+service+message are deduplicated.
- **Attribution & consent:** First/last-touch attribution stays bounded and non-PII; GA4 and Meta Pixel remain disabled by default and never receive query strings or contact-form fields.
- **Legal review:** Privacy and Cookie Policy drafts require legal approval before publication; do not claim GDPR/DPDP compliance without review.
