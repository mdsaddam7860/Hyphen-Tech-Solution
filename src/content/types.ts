/**
 * Content shapes mirror cms-content-model.md so each array can become a Payload
 * collection without changing the components that read it.
 */
export type Status = "published" | "draft";

export type Seo = { title: string; description: string; noindex?: boolean };

export type Block = { id?: string } & (
  | { type: "text"; heading: string; body: string[] }
  | { type: "list"; heading: string; intro?: string; items: { title: string; text: string }[] }
  | { type: "steps"; heading: string; items: { title: string; text: string }[] }
  | { type: "flow"; heading: string; intro?: string; steps: string[] }
  | { type: "table"; heading: string; intro?: string; columns: string[]; rows: string[][] }
  | { type: "faq"; heading: string; items: Faq[] });

export type Faq = { question: string; answer: string };

/** Claims that need the owner's confirmation. See claims.ts. */
export type ClaimKey = "workingTerms" | "priorWork" | "toolkitLink";

export type Kind = "page" | "service" | "platform" | "integration" | "industry" | "region" | "article" | "case-study" | "legal";

export type Entry = {
  kind: Kind;
  path: string;
  title: string;
  /** Short label used in menus, cards and breadcrumbs. */
  label: string;
  summary: string;
  seo: Seo;
  status: Status;
  requires?: ClaimKey;
  updatedAt: string;
  eyebrow?: string;
  /** Value for /contact?service= */
  serviceKey?: string;
  parent?: string;
  related?: string[];
  blocks: Block[];
  /** Platform ids that must all be approved before the page is public. */
  platforms?: string[];
  inDevelopment?: boolean;
  noSitemap?: boolean;
  /** Adds the note that product names belong to their owners. */
  productNames?: boolean;
};
