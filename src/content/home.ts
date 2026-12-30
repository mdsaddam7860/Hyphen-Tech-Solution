import { hrefFor, isLivePath } from "@/lib/content";
import {
  getPublicHomeCards,
  getPublicListedServices,
  getPublicVisiblePlatformKeys,
  getPublicVisiblePlatforms,
  isPublicClaimConfirmed,
} from "@/server/content/provider";

/** Cards with at least one approved service. */
export async function categoryCards() {
  return getPublicHomeCards();
}

type Flow = { route: string; title: string; text: string; path: string; key: string; cta: string; platforms: string[]; needs: string[] };

/** A flow is shown only when its services and every platform it names are approved. */
export async function flows() {
  const delivered: Flow[] = [
    { route: "HubSpot → NetSuite", title: "Deals to invoices", text: "Closed deals create customers, invoices and payment records without finance retyping them.", path: "/integrations/hubspot-netsuite", key: "hubspot-netsuite", cta: "HubSpot and NetSuite", platforms: ["hubspot", "netsuite"], needs: ["crm-erp-integration"] },
    { route: "ServiceM8 ↔ HubSpot", title: "Field jobs and sales, in step", text: "Companies, contacts, deals and notes sync both ways between the office and the field.", path: "/integrations/servicem8-hubspot", key: "servicem8-hubspot", cta: "Discuss this integration", platforms: ["servicem8", "hubspot"], needs: ["integration-engineering"] },
    { route: "Email → Zapier → HubSpot", title: "Automated lead intake", text: "Enquiry, update and cancellation emails become structured records, routed to the right owner.", path: "/services/workflow-automation", key: "workflow-automation", cta: "Workflow automation", platforms: ["zapier", "hubspot"], needs: ["workflow-automation"] },
  ];
  const general: Flow[] = [
    { route: "CRM ↔ ERP", title: "Sales and finance", text: "Customers, orders and invoices move between systems under agreed matching rules.", path: "/services/crm-erp-integration", key: "crm-erp", cta: "CRM and ERP integration", platforms: [], needs: ["crm-erp-integration"] },
    { route: "HubSpot → NetSuite", title: "Deals to invoices", text: "How a closed deal can create a customer and invoice without retyping.", path: "/integrations/hubspot-netsuite", key: "hubspot-netsuite", cta: "HubSpot and NetSuite", platforms: ["hubspot", "netsuite"], needs: ["crm-erp-integration"] },
    { route: "API ↔ API", title: "Systems without a connector", text: "Custom services for your own rules, objects and volumes.", path: "/services/api-integration", key: "api-integration", cta: "Custom API integration", platforms: [], needs: ["api-integration"] },
  ];
  const [listedArr, visiblePlatforms, priorWork] = await Promise.all([
    getPublicListedServices(),
    getPublicVisiblePlatformKeys(),
    isPublicClaimConfirmed("priorWork"),
  ]);
  const listed = new Set(listedArr.map((r) => r.id));
  const selected = (priorWork ? delivered : general).filter(
    (f) => f.platforms.every((id) => visiblePlatforms.has(id)) && f.needs.every((id) => listed.has(id)),
  );
  return Promise.all(
    selected.map(async (f) => ({
      route: f.route,
      title: f.title,
      text: f.text,
      href: await hrefFor(f.path, f.key),
      cta: (await isLivePath(f.path)) ? f.cta : "Discuss this integration",
    })),
  );
}

/** Names approved platforms only. Empty means the strip is hidden. */
export async function stack(): Promise<string[]> {
  const names = (await getPublicVisiblePlatforms()).map((p) => p.name);
  return names.length ? [...names, "REST APIs", "Node.js"] : [];
}

export async function standards() {
  const workingTerms = await isPublicClaimConfirmed("workingTerms");
  return [
    { title: "No double records", text: "Matching rules and repeat-safe writes, so a repeated event does not create a second entry." },
    { title: "API limits handled", text: "Batching, backoff and retries when a platform says slow down." },
    { title: "You can see what happened", text: "Structured logs for every sync run." },
    workingTerms
      ? { title: "It stays yours", text: "Source code and documentation at handover." }
      : { title: "Documented", text: "Field maps and run notes your team can follow." },
  ];
}

export async function process() {
  const workingTerms = await isPublicClaimConfirmed("workingTerms");
  return [
    { title: "Discuss", text: "Your goals, the systems you use and what a result is worth." },
    workingTerms
      ? { title: "Map and quote", text: "A field map, the approach and a written quote in milestones." }
      : { title: "Plan and agree", text: "The scope and approach, agreed before work starts." },
    { title: "Build and review", text: "Checked, then reviewed by you before it goes out." },
    { title: "Launch and hand over", text: "A monitored start, with notes on what was done." },
  ];
}

export const markets: { name: string; text: string; link?: { href: string; label: string } }[] = [
  { name: "India", text: "Delhi NCR and Patna. Working hours in IST." },
  { name: "United Arab Emirates", text: "Delivered remotely from India, with working hours that overlap Gulf Standard Time.", link: { href: "/uae", label: "Integration services for UAE businesses" } },
  { name: "SaaS companies", text: "Integrations between your product and the tools your customers already use, delivered remotely.", link: { href: "/services/api-integration", label: "Custom API integration" } },
];
