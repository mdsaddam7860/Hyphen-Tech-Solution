import "server-only";
import { approvals, type Decision } from "./approvals";
import { previewHeld } from "./claims";

/** Single definition of every category, service, ERP module and platform (CMS-ready: stable ids). */
export const categories = [
  { id: "integrate", title: "Integration & Automation", summary: "Make the systems you already run share data, and hand repeat work to rules you can check." },
  { id: "websites", title: "Websites & Software", summary: "Websites people can use, and software for what off-the-shelf tools cannot do." },
  { id: "marketing", title: "Digital Marketing", summary: "Be found, bring in enquiries and know where they came from." },
  { id: "ecommerce", title: "E-commerce", summary: "Build your online store and keep its catalogue and marketplace accounts in order." },
] as const;

/** Homepage cards. A card shows only when one of its services may be listed. */
export const homeCards = [
  { id: "integration", title: "Integration & Automation", text: "Connect CRM, ERP and APIs, automate repeat work and build custom software.", href: "/services#integrate", cta: "Explore integration services", services: ["integration-engineering", "crm-erp-integration", "api-integration", "ipaas-implementation", "workflow-automation", "custom-software-engineering"] },
  { id: "websites", title: "Website Design & Development", text: "Business and custom websites in Next.js or WordPress, plus redesign and speed work.", href: "/services/web-development", cta: "Explore website services", services: ["web-development"] },
  { id: "performance", title: "Performance Marketing", text: "Google and Meta ads for lead generation, with conversion tracking agreed before spend.", href: "/services/paid-advertising", cta: "Explore performance marketing", services: ["paid-advertising"] },
  { id: "seo", title: "SEO & Search Visibility", text: "Technical, on-page and local SEO built on keyword research. No ranking promises.", href: "/services/seo", cta: "Explore SEO services", services: ["seo"] },
  { id: "social", title: "Social Media Management", text: "Strategy, content planning, publishing and reporting for your accounts.", href: "/services/social-media-marketing", cta: "Explore social media", services: ["social-media-marketing"] },
  { id: "ecommerce", title: "E-commerce & Marketplace Management", text: "Online store builds, store and catalogue upkeep, and marketplace seller accounts.", href: "/services#ecommerce", cta: "Explore e-commerce services", services: ["ecommerce-development", "ecommerce-management", "marketplace-management"] },
] as const;

export type CategoryId = (typeof categories)[number]["id"];

export type ServiceRecord = {
  id: string;
  category: CategoryId;
  slug: string;
  anchor?: string;
  title: string;
  navLabel: string;
  summary: string;
  /** Proposed only. Drives the label in review mode, never publication. */
  inDevelopment?: boolean;
  show: { nav: boolean; homepage: boolean; sitemap: boolean };
  regions: ("IN" | "AE")[];
};

const record = (category: CategoryId, id: string, slug: string, title: string, navLabel: string, summary: string, extra: Partial<ServiceRecord> = {}): ServiceRecord =>
  ({ id, category, slug, title, navLabel, summary, show: { nav: true, homepage: true, sitemap: true }, regions: ["IN", "AE"], ...extra });

export const serviceRecords: ServiceRecord[] = [
  record("integrate", "integration-engineering", "integration-engineering", "Integration engineering", "Integration engineering", "Make your CRM, ERP and operational tools share one version of each customer, job and invoice."),
  record("integrate", "crm-erp-integration", "crm-erp-integration", "CRM and ERP integration", "CRM and ERP integration", "Connect sales and finance so a won deal does not have to be retyped as a customer and an invoice."),
  record("integrate", "api-integration", "api-integration", "Custom API integration", "Custom API integration", "Node.js and TypeScript services that connect systems when a connector cannot express your rules."),
  record("integrate", "ipaas-implementation", "ipaas-implementation", "iPaaS implementation", "iPaaS implementation", "Connector workflows set up with naming, error handling and documentation your team can follow."),
  record("integrate", "workflow-automation", "workflow-automation", "Workflow automation", "Workflow automation", "Lead intake, record creation and hand-offs that run on rules, with a log of what happened."),
  record("integrate", "whatsapp-automation", "workflow-automation", "WhatsApp automation", "WhatsApp automation", "Confirmations, reminders and status updates on WhatsApp, triggered by events in your systems.", { anchor: "whatsapp-automation" }),
  record("integrate", "ai-automation", "ai-automation", "AI automation and AI agents", "AI automation and agents", "AI-assisted workflows with human review and logging. A capability we are developing.", { inDevelopment: true }),
  record("integrate", "ai-voice-agents", "ai-voice-agents", "AI voice agents", "AI voice agents", "Voice agents for enquiry handling and follow-up. In development: talk to us about a pilot.", { inDevelopment: true }),
  record("websites", "web-development", "web-development", "Website design and development", "Website design and development", "Business and custom websites, with enquiry forms that reach your CRM."),
  record("websites", "website-redesign", "web-development", "Website redesign and optimization", "Redesign and optimization", "Rework an existing site so it is clearer, faster and easier to update.", { anchor: "redesign" }),
  record("websites", "ui-ux-design", "ui-ux-design", "UI/UX design", "UI/UX design", "Interface design for websites and internal tools, from user flows to accessible screens."),
  record("websites", "website-maintenance", "website-maintenance", "Website maintenance and optimization", "Maintenance and optimization", "Updates, backups, fixes and speed work that keep a website usable."),
  record("websites", "custom-software-engineering", "custom-software-engineering", "Custom software engineering", "Custom software", "Node.js and TypeScript services and internal tools for the logic off-the-shelf systems cannot hold."),
  record("websites", "erp-solutions", "erp-solutions", "ERP solutions", "ERP solutions", "ERP modules for schools, hospitals and manufacturers, confirmed one by one."),
  record("marketing", "paid-advertising", "paid-advertising", "Performance marketing", "Performance marketing", "Google Ads and Meta Ads campaigns, with measurement agreed before budget is spent."),
  record("marketing", "lead-generation", "paid-advertising", "Lead generation campaigns", "Lead generation", "Campaigns planned around enquiries, with landing pages and follow-up agreed.", { anchor: "lead-generation", show: { nav: false, homepage: true, sitemap: true } }),
  record("marketing", "conversion-tracking", "analytics-tracking", "Conversion tracking and attribution", "Conversion tracking", "Know which source each enquiry came from, in a way you can check."),
  record("marketing", "meta-pixel", "meta-pixel-capi", "Meta Pixel implementation", "Meta Pixel", "Meta Pixel set up around the actions that matter to you, with testing."),
  record("marketing", "seo", "seo", "SEO and search visibility", "SEO and search visibility", "Technical and on-page search work with clear reporting. No ranking promises."),
  record("marketing", "local-seo", "seo", "Local SEO", "Local SEO", "Help nearby customers find you in Search and Maps.", { anchor: "local-seo" }),
  record("marketing", "keyword-research", "seo", "Keyword research", "Keyword research", "Find the words your buyers use and decide which page answers each.", { anchor: "keyword-research", show: { nav: false, homepage: true, sitemap: true } }),
  record("marketing", "social-media-marketing", "social-media-marketing", "Social media management", "Social media management", "Strategy, content planning, publishing and reporting for your social accounts."),
  record("marketing", "digital-marketing", "digital-marketing", "Digital marketing", "Digital marketing", "Search, ads, social, content and email planned together and measured against enquiries."),
  record("marketing", "content-marketing", "digital-marketing", "Content marketing", "Content marketing", "Content that answers what buyers ask before they contact you.", { anchor: "content-marketing" }),
  record("marketing", "email-marketing", "digital-marketing", "Email marketing", "Email marketing", "Permission-based email to follow up enquiries and keep customers informed.", { anchor: "email-marketing" }),
  record("marketing", "cro", "digital-marketing", "Conversion rate optimization", "Conversion rate optimization", "Find where visitors drop off and fix it.", { anchor: "cro" }),
  record("marketing", "marketing-technology", "marketing-technology", "Marketing technology implementation", "Marketing technology", "Forms, CRM and analytics connected so each enquiry keeps its source."),
  record("marketing", "meta-capi", "meta-pixel-capi", "Meta Conversions API", "Meta Conversions API", "Server-side events alongside the browser pixel, with deduplication."),
  record("marketing", "ga4", "analytics-tracking", "Google Analytics 4", "Google Analytics 4", "GA4 set up with agreed events."),
  record("marketing", "gtm", "analytics-tracking", "Google Tag Manager", "Google Tag Manager", "A documented tag container your team can follow."),
  record("ecommerce", "ecommerce-development", "ecommerce-development", "E-commerce development", "E-commerce development", "Online stores connected to stock, accounting and CRM."),
  record("ecommerce", "ecommerce-management", "ecommerce-management", "Store and catalogue management", "Store and catalogue management", "Day-to-day upkeep of your online store and its product catalogue."),
  record("ecommerce", "marketplace-management", "marketplace-management", "Marketplace account management", "Marketplace account management", "Seller account setup and upkeep on Amazon, Flipkart and Meesho."),
];

export const erpSectors = [
  { id: "schools", name: "Schools and colleges", care: "Records about children need consent and restricted access.", modules: [["fees", "Online fee collection", "Takes fee payments through a payment gateway."], ["attendance", "Student and staff attendance", "Records daily attendance."], ["exams", "Exams and report cards", "Holds marks and produces report cards."], ["bus", "School bus GPS logs", "Keeps a log of bus journeys."]] },
  { id: "hospitals", name: "Hospitals and clinics", care: "Patient data needs role-based access, minimal copying and a clear legal basis. No compliance certification is claimed.", modules: [["opd", "OPD registration and appointments", "Registers patients and books visits."], ["billing", "Patient billing", "Records charges against a visit."], ["invoices", "Invoices", "Produces invoices."], ["reports", "Management reports", "Summarises activity for managers."]] },
  { id: "manufacturing", name: "Manufacturing", care: "Item codes and units must match across systems.", modules: [["planning", "Production planning", "Plans what to make and when."], ["inventory", "Inventory", "Tracks stock."], ["dispatch", "Dispatch", "Records what leaves and for whom."], ["erp-reporting", "Reporting", "Reports across production and stock."]] },
] as const;

export const platformRecords = [
  { id: "hubspot", name: "HubSpot", text: "CRM records, deals and custom properties connected through its APIs.", href: "/integrations/hubspot" },
  { id: "netsuite", name: "NetSuite", text: "Customers and invoices created from sales data with matching rules.", href: "/integrations/hubspot-netsuite" },
  { id: "servicem8", name: "ServiceM8", text: "Field jobs, companies and notes kept in step with the office CRM.", href: "/contact?service=servicem8-hubspot" },
  { id: "zapier", name: "Zapier", text: "Connector workflows for lead intake, routing and record updates.", href: "/services/ipaas-implementation" },
  { id: "n8n", name: "n8n", text: "Workflow automation that can be self-hosted.", href: "/services/ipaas-implementation" },
  { id: "workato", name: "Workato", text: "Integration workflows across business applications.", href: "/services/ipaas-implementation" },
  { id: "celigo", name: "Celigo", text: "Integration flows between business applications.", href: "/services/ipaas-implementation" },
  { id: "snaplogic", name: "SnapLogic", text: "Data and application integration pipelines.", href: "/services/ipaas-implementation" },
  { id: "wordpress", name: "WordPress", text: "Content-managed business websites.", href: "/services/web-development" },
  { id: "nextjs", name: "Next.js", text: "Fast websites and web applications.", href: "/services/web-development" },
] as const;

/* ---------- Visibility selectors: every surface uses these ---------- */

export const isApproved = (d: Decision | undefined): boolean =>
  Boolean(d && d.publish === "yes" && d.status && d.delivery && d.evidence && d.wordingApproved && d.finalApproval &&
    !(d.delivery === "planned" && d.status !== "in-development"));

const serviceVisible = (id: string) => previewHeld || isApproved(approvals.services[id]);

export const visibleErpSectors = () =>
  erpSectors
    .map((s) => ({ ...s, modules: s.modules.filter(([id]) => previewHeld || isApproved(approvals.erpModules[id])) }))
    .filter((s) => s.modules.length);

export function platformVisible(id: string): boolean {
  if (previewHeld) return true;
  const d = approvals.platforms[id];
  return isApproved(d) && Boolean(d?.canDeliver && d.acceptingProjects && d.claim && d.claim !== "not-offered");
}

export const platformClaim = (id: string) => approvals.platforms[id]?.claim ?? "can-implement";
export const visiblePlatforms = () => platformRecords.filter((p) => platformVisible(p.id));

export function pageLive(slug: string): boolean {
  const primaryOk = serviceRecords.some((r) => r.slug === slug && !r.anchor && serviceVisible(r.id));
  return primaryOk && (slug !== "erp-solutions" || visibleErpSectors().length > 0);
}

/** Services that may be listed or linked anywhere. */
export const listedServices = () => serviceRecords.filter((r) => serviceVisible(r.id) && pageLive(r.slug));

export const visibleMembers = (slug: string) => serviceRecords.filter((r) => r.slug === slug && serviceVisible(r.id));

export const inDevelopment = (r: ServiceRecord) =>
  approvals.services[r.id]?.status === "in-development" || (!approvals.services[r.id] && Boolean(r.inDevelopment));

export const serviceHref = (r: ServiceRecord) => `/services/${r.slug}${r.anchor ? `#${r.anchor}` : ""}`;
