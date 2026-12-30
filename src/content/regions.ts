import type { Entry } from "./types";

export const regions: Entry[] = [
  {
    kind: "region", path: "/uae", label: "United Arab Emirates", title: "CRM and ERP integration for UAE businesses", status: "published", updatedAt: "2026-12-27",
    eyebrow: "United Arab Emirates", serviceKey: "crm-erp",
    summary: "Integration and automation delivered remotely from India, with working hours that overlap the UAE day.",
    seo: { title: "System Integration for UAE Businesses", description: "Remote CRM, ERP and API integration for UAE businesses, delivered from India with Gulf working-hour overlap." },
    related: ["/integrations/hubspot", "/integrations/hubspot-netsuite", "/services/crm-erp-integration", "/services/workflow-automation"],
    blocks: [
      { type: "text", heading: "How we work with you", body: ["We are based in India and deliver remotely. We do not have a UAE office.", "Calls, demos and reviews happen online, with written notes after each."] },
      { type: "text", heading: "Hours", body: ["Gulf Standard Time is 1 hour 30 minutes behind India Standard Time, so most of the UAE working day overlaps ours."] },
      { type: "list", heading: "Common starting points", items: [
        { title: "Sales to finance", text: "Won deals creating customers and invoices without re-keying." },
        { title: "Enquiry handling", text: "Website and email leads reaching the right person in the CRM." },
        { title: "Field and office", text: "Job updates visible to sales and accounts." },
      ] },
      { type: "text", heading: "Data and commercial terms", body: ["Data handling is agreed per project, including where data is processed and who can access it. Take legal advice on obligations that apply to you.", "Currency and invoicing arrangements are confirmed in your proposal."] },
    ],
  },
  {
    kind: "region", path: "/india", label: "India", title: "Integration and automation for businesses in India", status: "draft", updatedAt: "2026-12-27",
    summary: "Second-release page.", seo: { title: "System Integration Services in India", description: "Draft." },
    blocks: [{ type: "text", heading: "Working model", body: ["Delivery from India, with working hours in IST."] }],
  },
];
