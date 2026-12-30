import type { Entry } from "./types";

export const industryWorkflows = [
  { slug: "healthcare", name: "Healthcare", text: "Referrals and patient admin records moving between intake and billing tools.", care: "Health data needs tight access, minimal copying and a clear legal basis." },
  { slug: "education", name: "Education", text: "Admissions enquiries, fee records and student systems kept in step.", care: "Records about children need consent and restricted access." },
  { slug: "manufacturing", name: "Manufacturing", text: "Orders, stock and invoices shared between sales and ERP.", care: "Item codes and units must match exactly across systems." },
  { slug: "retail-ecommerce", name: "Retail and e-commerce", text: "Store orders, inventory and accounting reconciled.", care: "Peaks in order volume make rate limits and queues matter." },
  { slug: "real-estate", name: "Real estate", text: "Listing enquiries routed to owners and tracked to close.", care: "Portal leads arrive in many formats and are often duplicated." },
  { slug: "professional-services", name: "Professional services", text: "Client intake, projects and invoicing without retyping.", care: "Client confidentiality limits what should be synced." },
];

/** Detail pages stay drafts until there is real proof for the industry. */
export const industries: Entry[] = industryWorkflows.map((i) => ({
  kind: "industry", path: `/industries/${i.slug}`, label: i.name, title: `Integrations for ${i.name.toLowerCase()}`, status: "draft", updatedAt: "2026-12-27",
  summary: i.text, seo: { title: `${i.name} System Integration`, description: i.text },
  blocks: [
    { type: "text", heading: "A typical workflow", body: [i.text] },
    { type: "text", heading: "Data handling", body: [i.care] },
    { type: "text", heading: "Proof needed", body: ["This page publishes only with evidence of work or a demo for this industry."] },
  ],
}));
