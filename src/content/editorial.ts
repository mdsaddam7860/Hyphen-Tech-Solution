import type { Entry } from "./types";

/** Template previews only. No article or case study is published yet. */
export const articles: Entry[] = [
  {
    kind: "article", path: "/blog/sample-article", label: "Sample article", title: "Sample article (template preview)", status: "draft", updatedAt: "2026-12-27",
    summary: "Placeholder used to review the article layout.", seo: { title: "Sample article", description: "Template preview.", noindex: true },
    related: ["/services/api-integration"],
    blocks: [{ type: "text", heading: "A section heading", body: ["Body text for reviewing line length, spacing and hierarchy."] }, { type: "flow", heading: "A diagram", steps: ["First", "Second", "Third"] }],
  },
];

export const caseStudies: (Entry & { evidence: "Client project" | "Prior engineering experience" | "Demo build" })[] = [
  {
    kind: "case-study", evidence: "Demo build", path: "/case-studies/sample-demo", label: "Sample case study", title: "Sample case study (template preview)", status: "draft", updatedAt: "2026-12-27",
    summary: "Placeholder used to review the case study layout.", seo: { title: "Sample case study", description: "Template preview.", noindex: true },
    related: ["/integrations/hubspot"],
    blocks: ["Problem", "Constraints", "Design", "Failure handling", "Result", "Handover"].map((h) => ({ type: "text" as const, heading: h, body: ["Placeholder text."] })),
  },
];
