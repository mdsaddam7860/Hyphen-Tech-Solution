import type { Block, Entry } from "./types";

const updatedAt = "2026-12-27";
const access: Block = { type: "text", heading: "Access we need", body: [
  "A sandbox or test account where available, and a dedicated integration user or private app token with only the permissions the sync needs.",
  "Please never send passwords or keys through the contact form.",
] };
const routes: Block = { type: "table", heading: "Built-in connector, iPaaS or custom", columns: ["Route", "Fits when", "Watch for"], rows: [
  ["Built-in or marketplace connector", "Standard objects and simple rules", "Limited matching and custom objects"],
  ["iPaaS workflow", "Moderate volume, a few conditions", "Cost per task and error replay"],
  ["Custom service", "Your own rules, objects or volumes", "Needs an owner and hosting"],
] };
const edges: Block = { type: "list", heading: "Edge cases we plan for", items: [
  { title: "Duplicates", text: "Two companies with near-identical names need a matching rule, not a guess." },
  { title: "Partial failures", text: "If one step fails, the retry must not repeat the steps that worked." },
  { title: "Rate limits", text: "Both platforms limit requests, so writes are paced and retried." },
  { title: "Historical data", text: "Backfill is run and checked separately from the live sync." },
] };

const integration = (slug: string, e: Omit<Entry, "kind" | "path" | "updatedAt" | "status">, status: Entry["status"] = "published"): Entry =>
  ({ kind: "integration", path: `/integrations/${slug}`, updatedAt, status, ...e });

export const integrations: Entry[] = [
  integration("hubspot", {
    platforms: ["hubspot"],
    label: "HubSpot", title: "HubSpot integration", eyebrow: "Integration", serviceKey: "hubspot",
    summary: "Connect HubSpot with your ERP, field service tool, forms and internal systems.",
    seo: { title: "HubSpot Integration Services", description: "HubSpot API integration for contacts, companies, deals and custom data, with duplicate protection and rate-limit handling." },
    related: ["/integrations/hubspot-netsuite", "/services/api-integration", "/services/workflow-automation", "/services/crm-erp-integration"],
    blocks: [
      { type: "table", heading: "At a glance", columns: ["Item", "Options"], rows: [
        ["Direction", "Into HubSpot, out of HubSpot, or both ways"], ["Triggers", "Webhooks, workflows or scheduled delta checks"], ["Objects", "Contacts, companies, deals, notes and custom properties"], ["Authentication", "Private app token or OAuth 2.0"],
      ] },
      { type: "table", heading: "Example field map", intro: "Illustrative. Your map is agreed before building.", columns: ["HubSpot", "Other system", "Rule"], rows: [
        ["Company name and domain", "Account", "Match on domain first, then name"], ["Contact email", "Person", "Unique key"], ["Deal stage", "Order or job status", "Mapped value list"],
      ] },
      { type: "flow", heading: "Data flow", steps: ["Trigger", "Validate", "Search before create", "Write and associate", "Log"] },
      routes, edges, access,
      { type: "faq", heading: "Questions", items: [
        { question: "Will the integration create duplicate contacts?", answer: "It is designed to search on an agreed key before creating, and to be safe to retry. Existing duplicates are best cleaned first." },
        { question: "Does it use our HubSpot API limits?", answer: "Yes. Requests are batched and paced, and only changed records are read where possible." },
      ] },
    ],
  }),
  integration("hubspot-netsuite", {
    platforms: ["hubspot", "netsuite"],
    label: "HubSpot and NetSuite", title: "HubSpot and NetSuite integration", eyebrow: "HubSpot → NetSuite", serviceKey: "hubspot-netsuite",
    summary: "Turn a closed deal into a customer and invoice in NetSuite without retyping.",
    seo: { title: "HubSpot NetSuite Integration", description: "Sync HubSpot deals to NetSuite customers and invoices with company matching, retries and logs." },
    related: ["/integrations/hubspot", "/services/crm-erp-integration", "/services/api-integration"],
    blocks: [
      { type: "table", heading: "At a glance", columns: ["Item", "Typical choice"], rows: [
        ["Direction", "HubSpot to NetSuite; payment status back if needed"], ["Trigger", "Deal reaches an agreed stage"], ["Objects", "Customer, invoice, payment"], ["Key rule", "One company matches one customer"],
      ] },
      { type: "table", heading: "Example field map", intro: "Illustrative. Your map is agreed before building.", columns: ["HubSpot", "NetSuite", "Rule"], rows: [
        ["Company", "Customer", "Match before create"], ["Deal amount and line items", "Invoice lines", "Items mapped to NetSuite item records"], ["Deal ID", "External ID", "Stops a second invoice"],
      ] },
      { type: "flow", heading: "Data flow", steps: ["Deal closed", "Check required fields", "Find or create customer", "Create invoice once", "Store the link and log"] },
      routes, edges, access,
      { type: "faq", heading: "Questions", items: [
        { question: "Can finance review before an invoice is created?", answer: "Yes. The sync can create a sales order or a pending record for approval, depending on how you bill." },
      ] },
    ],
  }),
  integration("netsuite", {
    label: "NetSuite", title: "NetSuite integration", platforms: ["netsuite"], serviceKey: "netsuite", summary: "Draft for the second release.",
    seo: { title: "NetSuite Integration Services", description: "Draft." }, blocks: [routes, edges, access],
  }, "draft"),
  integration("servicem8-hubspot", {
    platforms: ["servicem8", "hubspot"],
    label: "ServiceM8 and HubSpot", title: "ServiceM8 and HubSpot integration", serviceKey: "servicem8-hubspot", eyebrow: "ServiceM8 ↔ HubSpot",
    summary: "Draft for the second release.", seo: { title: "ServiceM8 HubSpot Integration", description: "Draft." }, blocks: [routes, edges, access],
  }, "draft"),
];
