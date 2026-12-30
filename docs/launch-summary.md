# Launch summary, 29 December 2026

## Recommendation

- **Ready for your local testing and approval.**
- **Not yet ready for production.** Nothing has been deployed, published or changed in DNS.
- The site can go live with the enquiry form off (email, WhatsApp and phone work).
  The contact page then shows a disabled form with a notice. If you prefer not to
  show that, wait until email and privacy are ready.

## Owner decisions applied

| Topic | Decision |
|---|---|
| Delivered (in-house) | The six core services; HubSpot, NetSuite, Zapier |
| Offered, in-house | Websites, redesign, Next.js, WordPress, conversion tracking, Meta Pixel, e-commerce websites |
| Offered, in-house or contractor | Google and Meta Ads, lead generation, SEO, local SEO, keyword research, social media, store and catalogue management, marketplace accounts (Amazon, Flipkart, Meesho) |
| Unpublished | UI/UX design, website maintenance, GA4, Tag Manager, Conversions API, content and email marketing, conversion rate optimization, marketing technology, general digital marketing page, WhatsApp, AI, ERP, ServiceM8 |
| Enquiries | Email through Resend; form off |
| Hosting | VPS |
| Privacy policy | Drafted for your review; stays unpublished |

Delivery arrangements and Delivered/Offered status are internal.

## Completed

- Full service offering approved in code: 19 service entries and five platforms.
  Production mode lists 25 URLs in the sitemap.
- Four menu groups, six homepage cards, two new pages
  (`ecommerce-management`, `marketplace-management`) and new sections for custom
  websites, Next.js, WordPress, redesign, lead generation and keyword research.
- Homepage, services page, About, footer and metadata reworded for the wider offering.
- "In development" label added to desktop and mobile menus. The AI services are
  unapproved, so visitors see neither them nor the label.
- Enquiry email: server validation, honeypot, 3-second minimum, rate limit
  (5 per visitor per 10 minutes, 80 per day), one safe retry, no personal data in logs.
- Production gate: form needs a configured destination, a published and complete
  privacy policy, and `ENQUIRY_FORM_ENABLED=1`.
- Privacy policy draft. It cannot go live while any `[CONFIRM: ...]` remains.
- VPS files: nginx, systemd, deploy, rollback, environment template, guide.
- README and `.env.example` updated.

## Files changed

Launch preparation added `deploy/`, `docs/deployment.md`, `scripts/test-email.mjs`
and the enquiry delivery code in `src/lib/leads/`.

The service expansion changed: `README.md`, `scripts/check-routes.mjs`,
`src/app/(site)/page.tsx`, `src/app/(site)/platforms/page.tsx`,
`src/components/layout/footer.tsx`, `src/components/ui/category-icon.tsx`,
`src/components/ui/entry-page.tsx`, `src/content/approvals.ts`,
`src/content/home.ts`, `src/content/pages.ts`, `src/content/registry.ts`,
`src/content/services.ts`, `src/content/site.ts`, `src/content/types.ts`.

## Test results (run 29 December 2026)

| Test | Result |
|---|---|
| Typecheck, lint, production build | No errors |
| Route crawl, production mode | 26 pages, 0 problems |
| Route crawl, preview with unconfirmed services | 30 pages, 0 problems |
| SEO, metadata and leak audit (including old prices, promises and delivery wording) | No problems in either mode |
| Browser tests (menus, keyboard, overflow, accessibility scan, anchors) | 52 of 52 |
| Homepage cards, new sections, contact options, menus and focus | 30 of 30 |
| Approval selector tests | 11 of 11 |
| Enquiry delivery against a stand-in email server | 23 of 23 |
| Production form gate | 5 of 5 cases behaved correctly |
| nginx over HTTPS: redirects, headers, form submission, spoofed address | Passed earlier today; not rerun |
| Deploy, second deploy, rollback, broken build | Passed earlier today; scripts unchanged, not rerun |
| `npm audit --omit=dev` | 0 known vulnerabilities |
| ZIP extracted into an empty folder: `npm ci`, typecheck, lint, build, route crawl | Passed, 0 problems |

The browser, selector and delivery test scripts were run from the build workspace
and are not part of this package.

## Known limitations

- **No real email has been sent.** Delivery was tested against a stand-in only.
- Deployment was tried in a test container with a stand-in for systemd and a
  self-signed certificate, not on your VPS. IPv6 lines in the nginx file were not
  tested (the container has no IPv6).
- Tested in Chromium only. Safari, Firefox and real phones are untested.
- Page speed has not been measured.
- The rate limit is held in memory and resets on restart.
- An enquiry that fails to send is not stored; the visitor is told and offered
  email or WhatsApp.
- `ai-automation` and `ai-voice-agents` labels were checked in preview mode only.
- Older files in `docs/` describe earlier checkpoints and are out of date where
  they differ from this page.

## Remaining blockers and your actions

Before launch:

1. Read the pages and approve the wording, especially the new website, marketing
   and e-commerce text, the Zapier "hands-on experience" line, the UAE page's
   "written notes after each" and "We reply by email". Confirm you can stand
   behind the working practices described (your approval before publishing,
   accounts kept in the client's name, agreed measurement before ad spend).
2. Provide the VPS and follow `docs/deployment.md`.
3. Record current DNS and back up the current site.
4. Give the go-ahead for the DNS change.

Before switching on the form:

5. Resend account, API key and verified sending domain.
6. A real test email that reaches `info@hyphentechsolution.com`.
7. Approve the privacy policy and fill in: address, VPS provider and country,
   mailbox provider, log retention, enquiry retention, reply time. Legal review
   is recommended; the draft makes no compliance claim.
