import type { Entry } from "./types";

const updatedAt = "2026-12-27";
const page = (path: string, label: string, title: string, summary: string, seoTitle: string, extra: Partial<Entry> = {}): Entry => ({
  kind: "page", path, label, title, summary, status: "published", updatedAt, seo: { title: seoTitle, description: summary }, blocks: [], ...extra,
});

export const pages: Entry[] = [
  page("/", "Home", "We Integrate Systems. Automate Operations. Engineer Growth.", "Websites, digital marketing, e-commerce and system integration for businesses in India and the UAE.", "Digital Growth and Technology Solutions"),
  page("/about", "About", "About Hyphen Tech Solution", "A digital growth and technology business based in India, working with businesses in India, the UAE and SaaS teams.", "About Us", {
    blocks: [
      { type: "text", heading: "What we do", body: ["We connect the systems a business already runs, automate the hand-offs between them and build custom software where connectors are not enough.", "We also offer website development, digital marketing and e-commerce support."] },
      { type: "list", heading: "How we behave", items: [
        { title: "Say when not to build", text: "If a connector you already have will do the job, we tell you." },
        { title: "Design for failure", text: "Retries, duplicate protection and logs are part of the first version." },
        { title: "Claim what we can show", text: "No invented client lists, ratings or figures." },
      ] },
      { type: "text", heading: "Where we are", body: ["We work from India and serve UAE and SaaS clients remotely."] },
    ],
  }),
  page("/contact", "Contact", "Book a consultation", "Tell us what you move by hand today. We reply by email.", "Contact and Consultation"),
  page("/contact/thank-you", "Thank you", "Enquiry received", "We will reply by email.", "Thank you", { seo: { title: "Thank you", description: "Enquiry received.", noindex: true } }),
  page("/services", "Services", "Our services", "Websites, digital marketing, e-commerce, integration, automation and custom software services.", "Digital Growth and Technology Services"),
  page("/platforms", "Platforms", "Platforms we work with", "The platforms we work with, and where to read more about each.", "Integration Platforms"),
  page("/integrations", "Integrations", "Integrations", "How specific systems are connected: direction, objects, rules and failure handling.", "System Integrations"),
  page("/industries", "Industries", "Where integration problems show up", "Typical workflows by industry. These are not client references.", "Integration by Industry"),
  page("/blog", "Blog", "Blog", "Engineering notes on integration and automation.", "Blog", { status: "draft" }),
  page("/case-studies", "Case studies", "Case studies", "Integration work, labelled by the kind of evidence behind it.", "Case Studies", { status: "draft" }),
];

/** Unpublished until the owner supplies and approves each text. To publish one, set its status to "published". */
const legal = (slug: string, label: string, items: [string, string | string[]][], status: "draft" | "published" = "draft"): Entry => {
  const draft = status === "draft";
  return {
    kind: "legal", path: `/${slug}`, label, title: label, status, updatedAt: "2026-12-29",
    summary: draft ? `${label} for hyphentechsolution.com. Draft awaiting legal review.` : `${label} for hyphentechsolution.com.`,
    seo: { title: label, description: draft ? `${label}. Draft.` : `${label} for hyphentechsolution.com.`, noindex: draft },
    blocks: items.map(([heading, body]) => ({ type: "text", heading, body: [body].flat() })),
  };
};

export const legalPages: Entry[] = [
  // DRAFT for owner and legal review. Replace every [CONFIRM: ...] before publishing;
  // a page that still contains one is never shown in production.
  legal("privacy-policy", "Privacy Policy", [
    ["Who we are", ["Hyphen Tech Solution is operated by Md Saddam from India. [CONFIRM: registered or postal address]", "For any privacy question or request, email info@hyphentechsolution.com."]],
    ["What we collect", ["When you send the enquiry form: your name, business email, company, country, the service and systems you select, your project description and, if you choose to give it, a phone or WhatsApp number. We also record the time you gave consent, the page you sent the form from and any campaign tags in the page address.", "Please do not send passwords, access keys or other people's personal data through the form."]],
    ["Technical data", ["Our web server keeps access logs that include IP address, browser type, pages requested and time. The IP address is also used briefly to limit repeated form submissions. Logs are kept for [CONFIRM: 30 days].", "This site sets no advertising or analytics cookies and runs no third-party tracking scripts."]],
    ["Why we use it", ["To reply to your enquiry, discuss your project and prepare a proposal, and to keep the site secure and free of spam. We use enquiry details on the basis of the consent you give on the form. We do not sell them or add you to a marketing list."]],
    ["Who processes it", ["Resend delivers the form message to us by email. Our hosting provider [CONFIRM: VPS provider and server country] runs the website. Our email provider [CONFIRM: mailbox provider] stores the message.", "These providers may process data outside your country, including outside India and the United Arab Emirates."]],
    ["How long we keep it", ["Enquiries that do not become a project are deleted within [CONFIRM: 12 months] of our last contact. Where we work together, records are kept as the project agreement and the law require."]],
    ["Your choices", ["You can ask to see, correct or delete your details, or withdraw your consent, by emailing info@hyphentechsolution.com. We reply within [CONFIRM: 30 days]. If you are not satisfied, you may complain to the data protection authority that applies to you."]],
    ["Other sites", ["Links to WhatsApp and other services take you to sites with their own privacy terms."]],
    ["Changes", ["We update this page when our practice changes and show the date of the latest version."]],
  ]),
  legal("terms", "Terms and Conditions", [["Use of this site", "The content is general information and is not an offer. Project terms are set out in a written agreement."]]),
  legal("refund-cancellation", "Refund Policy", [["Project work", "Cancellation and refund terms are being reviewed and will be stated here and in project agreements."]]),
  legal("cookie-policy", "Cookie Policy (Draft — Legal Review Required)", [["Scope", ["Draft wording requiring human/legal review before publication. Necessary cookies support security and form delivery; optional analytics (GA4) and marketing (Meta Pixel) remain off by default."]], ["Changing or withdrawing consent", ["Use the Cookie settings control in the footer at any time to reject optional cookies or adjust preferences without affecting contact-form submission consent."]], ["Retention", ["Consent records are stored for up to 180 days in a first-party cookie; attribution parameters are kept up to 30 days without personal form fields."]]]),
  legal("disclaimer", "Disclaimer", [["Product names", "Product names belong to their owners. No partnership is implied."], ["Examples", "Diagrams, field maps and logs on this site are illustrative."]]),
  legal("accessibility", "Accessibility statement", [["Our target", "We aim to meet WCAG 2.2 level AA. An independent audit has not been carried out."], ["Report a problem", "Email info@hyphentechsolution.com and tell us the page and what went wrong."]]),
];
