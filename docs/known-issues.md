# Known issues (28 December 2026, after local implementation)

## Decisions needed
1. **Approvals conflict.** The sheet shows 22 of 28 services, 0 of 12 ERP modules and 5 of 10 platforms; a later message said 0. Everything is Pending until you decide.

## Blocks launch
1. The enquiry form is disabled: no lead destination and no approved privacy policy.
2. Legal texts and the Cookie Policy are not supplied; those pages return 404.
3. Indexed URL, redirects, robots, sitemap and hosted files of the live site are not verified.
4. With the safe default the site has 5 indexable pages and no service pages. It should not replace the live site in that state.

## Content to review
- The brand headline, About, UAE, industry, FAQ and call-to-action copy describe integration and automation work even with every service Pending. Confirm or edit it before launch.
- Service page copy is new and unreviewed.

## Technical debt and limitations
- `keyword-mapping.csv` lists target URLs, not publication state.
- With JavaScript off, the Services and Menu buttons do nothing; footer links and Talk to us work.
- Content-Security-Policy is minimal.
- Node 22 locally; architecture says Node 24.
- Tested in Chromium only; no screen reader, Lighthouse or external schema validation.
- ERP modules, platforms n8n, Workato, Celigo and SnapLogic, and six services have no approval.
