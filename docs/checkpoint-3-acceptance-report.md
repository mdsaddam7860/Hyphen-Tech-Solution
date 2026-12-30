# Checkpoint 3: review and acceptance testing (29 December 2026)

Local only. Nothing was deployed, published or changed in DNS or hosting.

**Recommendation: Ready for owner review. Not ready for production.**

## Configurations

| | Build | Purpose |
|---|---|---|
| A | `SITE_ENV=production`, no approvals | What would publish today |
| B | `APPROVAL_SCENARIO=sheet-r11` | Local preview of sheet revision 11 (always noindex) |
| C | Throwaway copy: sheet approvals, production mode | Production SEO of the service pages. Never served publicly |

## Defect found and fixed

**`PREVIEW_HELD=1` was honoured in production mode (high).** It would have published legal pages, held pages and unapproved services. It is now ignored when `SITE_ENV=production` (`claims.ts`, `site.ts`, `.env.example`). Verified with every preview switch set: unpublished pages return 404, sitemap has 5 URLs, a forced form submit is refused and nothing is logged.

## Route inventory

| Route | A | B | In sitemap (A / B) |
|---|---|---|---|
| /, /about, /contact, /industries, /uae | 200 | 200 | Yes / Yes |
| /contact/thank-you | 200 noindex | 200 noindex | No / No |
| /services | 404 | 200 | No / Yes |
| /services/: integration-engineering, crm-erp-integration, api-integration, ipaas-implementation, workflow-automation, ai-automation, ai-voice-agents, custom-software-engineering, web-development, ecommerce-development, ui-ux-design, digital-marketing, seo, paid-advertising, social-media-marketing, meta-pixel-capi, analytics-tracking | 404 | 200 | No / Yes |
| /services/: erp-solutions, website-maintenance, marketing-technology, web-ecommerce-development | 404 | 404 | No / No |
| /platforms, /integrations, /integrations/hubspot, /integrations/hubspot-netsuite | 404 | 200 | No / Yes |
| /platforms/zapier, /platforms/n8n, /integrations/netsuite, /integrations/servicem8-hubspot | 404 | 404 | No / No |
| /privacy-policy, /terms, /refund-cancellation, /cookie-policy, /disclaimer, /accessibility | 404 | 404 | No / No |
| /blog, /case-studies, /india, unknown addresses | 404 | 404 | No / No |

## Test results

| Test | Result |
|---|---|
| TypeScript, lint, production build (A and B) | Pass |
| Link and anchor crawl | A 6 pages, B 28, C 28, one-ERP-module build 29: 0 problems |
| Menus, keyboard, Escape, focus restoration, anchors, form errors, console | 52 of 52 |
| Five category cards and destinations, focus visibility, focus stays in mobile menu, no-JS form, axe with menus open | 16 of 16 |
| Overflow at 375, 390, 768, 1024, 1440 px | None |
| Publication selector tests | 10 of 10 |
| Preview against sheet revision 11 | 22 services, 0 ERP modules, 5 platforms: no differences; claims match |
| Preview approvals with `SITE_ENV=production` | Ignored: 0 services, 0 platforms |
| ERP gating (one module approved, temporary copy) | Only the Schools section with that module |
| Both phone numbers | On home and contact |
| Contact form in A | Fields and Send disabled; forced submit refused; no lead logged; no privacy link |
| Employer names, resume figures, personal handles in output | None found |
| Approval and Delivery data in pages, data payloads, scripts (A, B, C) | None found |
| Delivered or Offered badges | None |

## SEO audit (A and C)

- One self-referencing `www` canonical per indexable page; none duplicated.
- Unique titles and descriptions.
- Open Graph title, description, URL, type, site name and image on every sitemap page; image returns 200.
- JSON-LD on every sitemap page; it links only to published routes.
- Sitemap holds exactly the indexable pages: 5 in A, 27 in C. No noindex conflicts.
- Robots: production allows all but `/admin` and `/api/`; other modes disallow everything.
- External validators and social share debuggers were not used.

## Accessibility findings

axe reported no violations (pages at 375 and 1440 px; menus open at 768, 1024, 1440 px). Keyboard checks passed. Not tested: screen readers, Safari, Firefox, real devices, zoom to 200%. This is not a WCAG conformance audit.

## Outstanding defects

| # | Severity | Defect |
|---|---|---|
| 1 | High, needs your decision | In A, the headline, hero text, integration diagram, industry, "fails", "How a project runs" and market sections, FAQ, About, UAE and contact copy describe integration and automation services while every service is Pending. This does not meet "no unapproved service claims". Fix by approving those services or rewriting the copy. |
| 2 | Low | The desktop and mobile menus do not mark the two AI services "In development"; the cards and pages do. |

## Production migration blockers

1. Approvals: confirm 22 services and 5 platforms, or 0. ERP modules 0 of 12.
2. Legal texts and Cookie Policy; approval of the Accessibility statement.
3. Lead destination and approved privacy policy, so the form can be enabled.
4. The one indexed URL and Search Console Links report.
5. Hosting evidence: non-www and http redirects, current robots.txt, sitemap and file list.
6. The host must set `SITE_ENV=production` and no preview variables. Without it the site is noindex and preview switches would work if set.
7. Owner review of service page copy.
8. Checks on Safari, Firefox, a real phone and a screen reader; Lighthouse.
