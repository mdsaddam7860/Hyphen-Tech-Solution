> Superseded in part on 28 December 2026: see checkpoint-3-report.md.

# Component inventory

"Client" means it ships JavaScript to the browser. Everything else is a Server Component.

| Component | File | Type | Use |
|---|---|---|---|
| Header | layout/header.tsx | Server | Builds navigation from live pages |
| HeaderClient | layout/header-client.tsx | Client | Services panel and mobile menu (native dialog) |
| Footer | layout/footer.tsx | Server | Columns, contact, legal links, current year |
| Button styles | ui/button.tsx, globals.css | Server | Primary and secondary, light and dark |
| Card, CardGrid | ui/card.tsx | Server | Services, flows, related pages, listings |
| CtaBand | ui/cta-band.tsx | Server | Consultation and WhatsApp call to action |
| Breadcrumbs | ui/breadcrumbs.tsx | Server | Visible trail plus BreadcrumbList data |
| PageHero | ui/page-hero.tsx | Server | Dark heading band on inner pages |
| EntryPage | ui/entry-page.tsx | Server | Shared template for detail pages |
| Hub | ui/hub.tsx | Server | Shared layout for listing pages |
| Blocks | ui/blocks.tsx | Server | Text, list, steps, flow, table and FAQ sections |
| FaqList | ui/faq.tsx | Server | Native details/summary |
| JsonLd | ui/json-ld.tsx | Server | Escaped structured data |
| IntegrationMap | home/integration-map.tsx | Server | Hero diagram with text directions |
| SyncLog | home/sync-log.tsx | Server | Illustrative log panel |
| Field, TextField | forms/field.tsx | Client bundle | Labelled inputs with linked errors |
| ContactForm | forms/contact-form.tsx | Client | Validation display, pending state, error summary |
| Error boundary | app/error.tsx | Client | Required by Next.js |
| Not found | app/not-found.tsx | Server | 404 page |
