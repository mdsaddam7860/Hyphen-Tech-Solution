import { claim } from "./claims";
import type { Faq } from "./types";

const baseHomeFaqs: Faq[] = [
  { question: "Do we need custom code, or is a connector enough?", answer: "Often a built-in connector or a no-code tool is enough. We say which fits before proposing anything." },
  { question: "What do you need from us to start?", answer: "The systems involved, the data you move by hand, and sandbox or limited access once work is agreed." },
  { question: "How do you handle our credentials and data?", answer: "Access is limited to what the integration needs. Please never send passwords through the contact form." },
  { question: "What happens when a sync fails?", answer: "Failures are logged and retried where safe, with duplicate protection so a retry does not create a second record." },
];

const workingTermsFaq: Faq = {
  question: "How is a project priced?",
  answer: "A written quote split into milestones, after the field map is agreed.",
};

/** Pure synchronous FAQ reader for file fallback and database seeding. */
export const staticHomeFaqs = (includeHeld = false): Faq[] => [
  ...baseHomeFaqs,
  ...(includeHeld || claim("workingTerms") ? [workingTermsFaq] : []),
];

/** Preserves original sync signature for file-mode readers. */
export const homeFaqs = (): Faq[] => staticHomeFaqs(false);
