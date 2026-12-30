import { categories, inDevelopment, pageLive, platformVisible, serviceRecords, visibleErpSectors, visibleMembers } from "./registry";
import type { Block, Entry } from "./types";

const updatedAt = "2026-12-28";

type Items = [string, string][];
const list = (heading: string, items: Items, id?: string, intro?: string): Block =>
  ({ type: "list", heading, id, intro, items: items.map(([title, text]) => ({ title, text })) });
const text = (heading: string, body: string[], id?: string): Block => ({ type: "text", heading, body, id });
const flow = (heading: string, steps: string[]): Block => ({ type: "flow", heading, steps });
const faq = (...items: [string, string][]): Block => ({ type: "faq", heading: "Questions", items: items.map(([question, answer]) => ({ question, answer })) });
const steps = (items: Items): Block => ({ type: "steps", heading: "How we work on it", items: items.map(([title, t]) => ({ title, text: t })) });

const build = steps([["Discuss", "Your systems, the manual work and what a fix is worth."], ["Map and agree", "A field map and the approach, agreed before building."], ["Build and preview", "Tested against sample data, then reviewed by you."], ["Go live", "Monitored launch, documentation and handover."]]);
const design = steps([["Discuss", "Who will use it and what they need to do."], ["Outline", "Pages, flows and content agreed first."], ["Design and build", "Reviewed in a preview as it takes shape."], ["Launch", "Checks, handover notes and a plan for upkeep."]]);
const campaign = steps([["Review", "What you do now and what you can measure."], ["Plan and agree", "Channels, budget owner and the enquiries that count."], ["Run", "Changes made in small steps you can see."], ["Report", "What happened, what it suggests and what to change."]]);
const failure = list("What happens when something fails", [["Retries with backoff", "Temporary errors and rate limits are retried after a growing pause."], ["Duplicate protection", "Matching rules and repeat-safe writes stop a retry creating a second record."], ["Visible errors", "Records that cannot sync are logged with the reason so someone can act."]]);

type Page = { seoTitle: string; description: string; related: string[]; serviceKey?: string; parent?: string; productNames?: boolean; blocks: (has: (id: string) => boolean) => Block[] };
const svc = (slug: string) => `/services/${slug}`;

const content: Record<string, Page> = {
  "integration-engineering": {
    seoTitle: "System Integration Services", description: "CRM, ERP and API integration with field mapping, duplicate protection, retries and logs.",
    related: [svc("crm-erp-integration"), svc("api-integration"), "/integrations/hubspot", "/integrations/hubspot-netsuite"],
    blocks: () => [
      list("Problems it solves", [["Double entry", "The same customer or order is typed into two or three systems."], ["Conflicting records", "Sales, finance and operations each hold a different version."], ["Silent failures", "A script or connector stops and nobody notices for days."]]),
      list("What we build", [["CRM and ERP sync", "Customers, orders, invoices and payment status moving between sales and finance."], ["Custom API connections", "Authenticated, rate-aware services for systems without a suitable connector."], ["Migration and backfill", "Historical records loaded in batches and reconciled before the live sync starts."]]),
      flow("How data moves", ["Change detected in the source", "Validate required fields", "Match against existing records", "Create or update in the destination", "Log the result"]),
      failure,
      text("When not to build custom", ["If a built-in or marketplace connector covers your objects, direction and volume, use it. We will say so before proposing code."]),
      build,
    ],
  },
  "crm-erp-integration": {
    seoTitle: "CRM and ERP Integration Services", description: "Integrate CRM and ERP systems for customers, orders, invoices and payments, with deduplication and error handling.",
    serviceKey: "crm-erp", parent: svc("integration-engineering"),
    related: [svc("workflow-automation"), svc("ai-automation"), "/integrations/hubspot-netsuite", svc("api-integration")],
    blocks: () => [
      list("Problems it solves", [["Invoices wait for re-keying", "Finance copies deal details by hand before billing can start."], ["Sales cannot see payment status", "Account owners ask finance for information the ERP already holds."], ["Month-end reconciliation", "Totals differ between systems and have to be traced record by record."]]),
      { type: "table", heading: "Typical objects", intro: "An example only. The real map is agreed with your team.", columns: ["CRM", "ERP", "Usual direction"], rows: [["Company", "Customer", "CRM to ERP"], ["Deal or order", "Sales order or invoice", "CRM to ERP"], ["Product", "Item", "ERP to CRM"], ["Payment status field", "Payment", "ERP to CRM"]] },
      list("Decisions we settle first", [["System of record", "Which system wins when the same field differs."], ["Matching keys", "How a company in one system is recognised in the other."], ["Triggers", "Which event creates a record, and which only updates it."]]),
      failure,
      text("When not to build custom", ["Some CRM and ERP pairs have a connector that handles contacts and invoices well. Custom work earns its cost when you need your own objects, rules or volumes."]),
      build,
      faq(["Do you need access to our live ERP?", "Development uses a sandbox or test account where the platform offers one. Live access is limited to what the integration needs."], ["Can existing records be included?", "Yes. A backfill is planned separately, run in batches and checked before the ongoing sync is switched on."]),
    ],
  },
  "api-integration": {
    seoTitle: "Custom API Integration Services", description: "Custom REST API integrations in Node.js and TypeScript with OAuth 2.0, rate-limit handling, retries and logging.",
    parent: svc("integration-engineering"), related: [svc("integration-engineering"), svc("custom-software-engineering"), "/integrations/hubspot"],
    blocks: () => [
      list("What we build", [["REST integrations", "OAuth 2.0 or token authentication, pagination and typed request handling."], ["Scheduled and event-driven sync", "Webhooks where the platform supports them, delta polling where it does not."], ["For SaaS products", "Connections between your product and the tools your customers already use."]]),
      flow("A typical sync service", ["Receive webhook or run schedule", "Fetch only what changed", "Transform to the destination shape", "Write within rate limits", "Record outcome and checkpoint"]),
      failure,
      text("Ownership and operation", ["We agree where the service runs, who holds its credentials and who watches its alerts before it goes live."]),
      build,
    ],
  },
  "ipaas-implementation": {
    seoTitle: "iPaaS Implementation Services", description: "iPaaS workflow design and implementation with error handling, documentation and advice on when code fits better.",
    related: [svc("workflow-automation"), svc("api-integration")],
    blocks: () => [
      ...(platformVisible("zapier") ? [text("Platforms", ["We have hands-on experience building workflows with Zapier."])] : []),
      list("What we set up", [["Workflow design", "One clear job per workflow, with consistent names and owners."], ["Filters and paths", "Only the records that should move do, so destinations stay clean."], ["Error handling", "Alerts and a written routine for replaying failed tasks."], ["Handover notes", "What each workflow does and how to change it safely."]]),
      { type: "table", heading: "Connector or custom code", columns: ["Consider", "Connector platform", "Custom code"], rows: [["Time to first version", "Short", "Longer"], ["Complex matching", "Limited", "Flexible"], ["Cost as volume grows", "Rises with tasks", "Mostly hosting and upkeep"], ["Who can edit", "Trained team member", "Developer"]] },
      failure,
      build,
    ],
  },
  "workflow-automation": {
    seoTitle: "Workflow Automation Services", description: "Automate lead intake, routing and record updates, with error alerts and documentation.",
    related: [svc("crm-erp-integration"), svc("ai-automation"), "/integrations/hubspot", svc("ipaas-implementation")],
    blocks: (has) => [
      list("Problems it solves", [["Leads sit in an inbox", "Enquiry emails wait for someone to copy them into the CRM."], ["Routing by memory", "Who handles what depends on whoever saw the message first."], ["Updates get lost", "Changes and cancellations never reach the record they belong to."]]),
      list("What we build", [["Intake and parsing", "Forms and templated emails turned into structured records."], ["Routing rules", "Owner, pipeline and priority assigned from the content of the enquiry."], ["Follow-up triggers", "Tasks and notifications when a record changes state."]]),
      flow("How an enquiry moves", ["Message or form received", "Type identified", "Fields extracted and checked", "Record created or updated", "Owner notified"]),
      ...(has("whatsapp-automation") ? [list("WhatsApp automation", [["Triggered messages", "Confirmations, reminders and status updates sent from events in your CRM or ERP."], ["Opt-in and templates", "Consent captured first; messages use approved templates."], ["Hand-off and log", "A route to a person, and a record of what was sent."]], "whatsapp-automation", "Uses the WhatsApp Business Platform. Template approval and messaging charges apply, and delivery is not guaranteed.")] : []),
      failure,
      text("No-code or code", ["A no-code tool suits low volumes and simple branching. Code is worth it when volume, cost per task or rules outgrow it."]),
      build,
    ],
  },
  "ai-automation": {
    seoTitle: "AI Automation (In Development)", description: "AI-assisted workflows connected to your CRM, with human review and logging. A capability we are developing.",
    related: [svc("workflow-automation"), svc("crm-erp-integration")],
    blocks: () => [
      text("Where this stands", ["This service is in development. We are not offering it as an established production service. If the problem below is yours, we can discuss a small pilot."]),
      list("What we want to explore with you", [["Reading incoming messages", "Suggesting the type of enquiry and the fields in it."], ["Drafting replies", "A person checks and sends; nothing goes out unreviewed."], ["Flagging exceptions", "Passing unclear cases to your team."]]),
      list("Limits a pilot would set", [["Human review", "Decisions that affect people stay with people."], ["Data", "What may be sent to an AI provider is agreed first."], ["Measure", "Success and stop conditions are written down before starting."]]),
    ],
  },
  "ai-voice-agents": {
    seoTitle: "AI Voice Agents (In Development)", description: "Voice agents for enquiry handling and follow-up, connected to your CRM. In development: talk to us about a pilot.",
    related: [svc("ai-automation"), svc("workflow-automation")],
    blocks: () => [
      text("Where this stands", ["This service is in development. No production voice agent is being claimed. A pilot would be small and agreed in writing."]),
      list("Questions a pilot would answer", [["Which calls", "For example, answering common enquiries or arranging a callback."], ["Hand-off", "How a caller reaches a person at any point."], ["Record", "What is written to your CRM after a call."]]),
      text("Before any calls are made", ["Callers need to know they are speaking to an automated agent, and recording needs a lawful basis. Outbound calling needs a legal check for India and the UAE."]),
    ],
  },
  "custom-software-engineering": {
    seoTitle: "Custom Software Engineering", description: "Back-end services, data pipelines and internal tools in Node.js and TypeScript, built to connect to your systems.",
    related: [svc("erp-solutions"), svc("crm-erp-integration"), svc("api-integration")],
    blocks: () => [
      list("What we build", [["Back-end services and APIs", "Business rules exposed cleanly to the systems that need them."], ["Data pipelines", "Batched, restartable processing for large record sets."], ["Internal tools", "Small dashboards that show sync health and let staff correct records."]]),
      list("Engineering practice", [["Typed and tested", "TypeScript with tests around matching and transformation rules."], ["Observable", "Structured logs and alerts from the first release."], ["Secrets kept out of code", "Credentials live in the host's environment settings."]]),
      build,
    ],
  },
  "erp-solutions": {
    seoTitle: "ERP Solutions for Schools, Hospitals and Manufacturers", description: "ERP modules for schools, hospitals and manufacturers, configured per client.",
    related: [svc("crm-erp-integration"), svc("custom-software-engineering")],
    blocks: () => [
      ...visibleErpSectors().map((s) => list(s.name, s.modules.map(([, name, what]) => [name, what] as [string, string]), s.id, `Screens, fields, roles and reports are configured per client. ${s.care}`)),
      build,
    ],
  },
  "web-development": {
    seoTitle: "Website Design and Development", description: "Business and custom websites in Next.js or WordPress, website redesign and speed work, with enquiry forms that reach your CRM.",
    serviceKey: "web-development", productNames: true, related: [svc("seo"), svc("ecommerce-development"), svc("custom-software-engineering"), svc("ui-ux-design"), svc("website-maintenance")],
    blocks: (has) => [
      list("Problems it solves", [["Enquiries go nowhere", "A form sends an email that nobody tracks."], ["Slow or awkward on phones", "Visitors leave before reading."], ["Hard to update", "Small changes wait on a developer."]]),
      list("Business and custom websites", [["Business websites", "Pages built around what visitors need to find."], ["Custom development", "Features and layouts that a template cannot cover."], ["Forms into your CRM", "Each enquiry arrives as a record with its source."], ["Accessibility and speed", "Keyboard use, contrast and light pages from the start."]], "custom-websites"),
      ...(platformVisible("nextjs") ? [text("Next.js development", ["Suited to sites that need speed, custom features or a close link to other systems. Content editing is agreed at the start."], "nextjs")] : []),
      ...(platformVisible("wordpress") ? [text("WordPress development", ["Suited to sites your own team will edit often. Themes and plugins are kept few, so updates stay manageable."], "wordpress")] : []),
      ...(has("website-redesign") ? [list("Website redesign and optimization", [["Review first", "What works, what is slow and which pages people and search engines use."], ["Keep what counts", "Existing addresses are kept or redirected so links keep working."], ["Faster and clearer", "Images, scripts and page structure reworked."]], "redesign")] : []),
      design,
      faq(["Will our team be able to edit it?", "That is agreed at the start, because it decides how the site is built."], ["Next.js or WordPress?", "It depends on who edits the site and what it must connect to. We will recommend one and say why."]),
    ],
  },
  "ecommerce-development": {
    seoTitle: "E-Commerce Website Development", description: "Online stores connected to inventory, accounting and CRM, so orders do not have to be retyped.",
    related: [svc("ecommerce-management"), svc("marketplace-management"), svc("crm-erp-integration"), svc("paid-advertising")],
    blocks: () => [
      list("Problems it solves", [["Orders retyped", "Staff copy store orders into accounts."], ["Stock out of step", "The store sells what the warehouse does not have."], ["Unclear failures", "A payment or order stalls and no one is told."]]),
      list("What it covers", [["Catalogue and checkout", "Products, variants and a short checkout."], ["Payments", "Through a payment provider; card details are not stored by the site."], ["Back-office links", "Orders, stock and customers passed to the systems you use."]]),
      flow("From order to books", ["Order placed", "Payment confirmed", "Stock adjusted", "Invoice recorded", "Exceptions flagged"]),
      design,
    ],
  },
  "ui-ux-design": {
    seoTitle: "UI/UX Design Services", description: "Interface and experience design for websites and internal tools, from user flows to tested, accessible screens.",
    related: [svc("web-development"), svc("custom-software-engineering")],
    blocks: () => [
      list("What you get", [["User flows", "The steps people take, with the dead ends removed."], ["Wireframes and screens", "Reviewed before anything is coded."], ["Components and states", "Empty, loading and error states included."]]),
      list("How we check it", [["Tasks, not opinions", "Someone tries the job the screen is for."], ["Accessibility", "Contrast, focus order and labels against WCAG 2.2 AA targets."], ["Small screens", "Designed for phones as well as desktops."]]),
      design,
    ],
  },
  "website-maintenance": {
    seoTitle: "Website Maintenance and Speed Optimization", description: "Updates, backups, fixes and speed improvements that keep your website secure and usable.",
    related: [svc("web-development"), svc("seo")],
    blocks: () => [
      list("What it covers", [["Updates and backups", "Applied on a schedule, with a way back."], ["Fixes", "Broken forms, links and layouts."], ["Speed", "Images, scripts and hosting settings reviewed."]]),
      text("Scope", ["Response times and hours are set out in a written agreement."]),
      design,
    ],
  },
  "digital-marketing": {
    seoTitle: "Digital Marketing Services", description: "Search, ads, social, content and email planned together and measured against enquiries.",
    related: [svc("seo"), svc("paid-advertising"), svc("social-media-marketing")],
    blocks: (has) => [
      list("Problems it solves", [["Activity without a goal", "Posts and ads run with no agreed outcome."], ["Channels that do not connect", "Each is reported alone."], ["Enquiries not followed up", "Interest arrives and goes cold."]]),
      list("How the plan fits together", [["One goal", "The enquiry or sale that counts is agreed first."], ["Channel roles", "Each channel has a job and an owner."], ["One report", "Results are read side by side."]]),
      ...(has("content-marketing") ? [list("Content marketing", [["Topic research and plan", "Based on what buyers ask."], ["Articles and landing pages", "You review the subject matter before publishing."], ["Measured by enquiries", "Alongside traffic, and coordinated with SEO."]], "content-marketing")] : []),
      ...(has("email-marketing") ? [list("Email marketing", [["Lists and segments", "Permission-based only. We do not send to bought lists."], ["Sequences", "Welcome and follow-up messages connected to your CRM."], ["Control for readers", "Unsubscribe handling and reporting."]], "email-marketing")] : []),
      ...(has("cro") ? [list("Conversion rate optimization", [["Find drop-off", "Measurement, funnel and form review."], ["Prioritised changes", "A/B tests only where traffic can give a reliable answer."], ["No uplift promises", "With low traffic we use reviews and user feedback."]], "cro")] : []),
      campaign,
    ],
  },
  seo: {
    seoTitle: "SEO Services", description: "Technical, on-page and local SEO built on keyword research, with clear reporting. We do not promise rankings.",
    related: [svc("web-development"), svc("digital-marketing"), svc("website-maintenance")],
    blocks: (has) => [
      list("What it covers", [["Technical checks", "Crawling, indexing, speed and structured data."], ["On-page work", "Titles, headings, content and internal links."], ["Reporting", "What changed and what search data shows."]]),
      ...(has("local-seo") ? [list("Local SEO", [["Business profile", "Google Business Profile setup and upkeep."], ["Consistent details", "Name, address and phone matched across listings."], ["Local content", "Pages and a review-request routine."]], "local-seo", "Results depend on location and competition and are not promised.")] : []),
      ...(has("keyword-research") ? [list("Keyword research", [["Buyer language", "The words people use for what you sell, grouped by intent."], ["One page per topic", "So your own pages do not compete for the same search."], ["Priorities", "What to write or fix first, and why."]], "keyword-research")] : []),
      text("What we will not promise", ["No one controls search results. We do not guarantee positions or traffic."]),
      campaign,
    ],
  },
  "paid-advertising": {
    seoTitle: "Google Ads and Meta Ads Management", description: "Performance marketing on Google Ads and Meta Ads: campaign management and lead generation, with tracking agreed before budget is spent.",
    productNames: true, related: [svc("analytics-tracking"), svc("meta-pixel-capi"), svc("seo"), svc("digital-marketing")],
    blocks: (has) => [
      list("Problems it solves", [["Spend with no record", "Nobody can say which ad produced an enquiry."], ["Broad targeting", "Budget goes to people who will not buy."], ["Landing page mismatch", "The ad promises what the page does not show."]]),
      list("Campaign management", [["Google Ads", "Search campaigns organised by what people are looking for."], ["Meta Ads", "Facebook and Instagram campaigns organised by audience and offer."], ["Ad copy and creative", "Matched to the page each ad leads to, and approved by you."], ["Budget control", "Your budget, your accounts, changes reported."]]),
      ...(has("lead-generation") ? [list("Lead generation campaigns", [["Define a lead", "What counts as a useful enquiry is agreed first."], ["Offer and landing page", "One clear next step for each campaign."], ["Follow-up", "Where enquiries go and who answers them."]], "lead-generation", "Lead volume and quality depend on your offer, market and budget, and are not guaranteed.")] : []),
      text("Costs", ["Advertising spend is paid to the platforms and is separate from our work. Results are not guaranteed."]),
      campaign,
    ],
  },
  "social-media-marketing": {
    seoTitle: "Social Media Management Services", description: "Social media strategy, content planning, account management, creative coordination and performance reporting.",
    related: [svc("paid-advertising"), svc("seo"), svc("digital-marketing")],
    blocks: () => [
      list("What it covers", [["Strategy", "Goals, audiences and the channels your customers use."], ["Content planning", "A calendar planned ahead and approved by you."], ["Account management", "Publishing and replies, with a clear rule for what gets passed to your team."], ["Creative coordination", "Graphics and copy briefed, checked and scheduled."], ["Performance reporting", "Reach, engagement and enquiries, shown plainly."]]),
      list("What you keep", [["Accounts", "Pages and logins stay in your name."], ["Approval", "Nothing is posted that you have not agreed to."]]),
      campaign,
    ],
  },
  "ecommerce-management": {
    seoTitle: "E-Commerce Store and Catalogue Management", description: "Online store management, product catalogue upkeep and e-commerce optimization.",
    related: [svc("ecommerce-development"), svc("marketplace-management"), svc("api-integration")],
    blocks: () => [
      list("Problems it solves", [["Listings fall behind", "Prices, stock and details are out of date."], ["Uneven product data", "Titles, images and categories differ from item to item."], ["Upkeep takes the day", "Routine store tasks crowd out selling."]]),
      list("Store management", [["Routine updates", "Products, prices, offers and pages changed on request or on a schedule."], ["Order issues", "Exceptions noted and passed to whoever can resolve them."], ["Access", "You keep ownership of the store and its accounts."]]),
      list("Product catalogue management", [["Product data", "Titles, descriptions, attributes and variants kept consistent."], ["Images", "Named, sized and attached to the right item."], ["Categories", "A structure shoppers can follow."]], "catalogue"),
      list("E-commerce optimization", [["Find friction", "Product, cart and checkout pages reviewed."], ["Small changes", "Made in steps you can check."], ["No sales promises", "Results depend on product, price and demand."]], "optimisation"),
      text("Automating the routine", ["If stock or orders are copied between systems by hand, an integration may remove the task altogether."]),
      campaign,
    ],
  },
  "marketplace-management": {
    seoTitle: "Amazon, Flipkart and Meesho Account Management", description: "Seller account setup, product listings and routine upkeep on Amazon, Flipkart and Meesho.",
    productNames: true, related: [svc("ecommerce-management"), svc("ecommerce-development"), svc("paid-advertising")],
    blocks: () => [
      list("Marketplaces", [["Amazon", "Seller account setup and upkeep."], ["Flipkart", "Seller account setup and upkeep."], ["Meesho", "Seller account setup and upkeep."]]),
      list("What it covers", [["Account setup", "Registration steps and documents prepared with you."], ["Listings", "Product titles, details and images that follow each marketplace's rules."], ["Stock and prices", "Updates on an agreed routine."], ["Account health", "Notices and listing problems tracked and raised with you."]]),
      list("What to know first", [["Marketplace decisions", "Each marketplace decides account approval, listing acceptance and suspensions."], ["Fees", "Marketplace commissions, fees and advertising are paid separately."], ["No sales promises", "Sales depend on product, price, ratings and demand."]]),
      campaign,
    ],
  },
  "marketing-technology": {
    seoTitle: "Marketing Technology Implementation", description: "Connect forms, CRM, automation and analytics so each enquiry keeps its source from first click to sale.",
    serviceKey: "marketing-technology", related: [svc("analytics-tracking"), svc("crm-erp-integration")],
    blocks: () => [
      list("What it covers", [["Lead capture", "Forms that write clean records."], ["Routing", "Each enquiry reaches an owner."], ["Source", "Campaign details stored with the record."]]),
      build,
    ],
  },
  "meta-pixel-capi": {
    seoTitle: "Meta Pixel Setup", description: "Meta Pixel setup around agreed actions, with consent handling and testing.",
    related: [svc("paid-advertising"), svc("analytics-tracking")],
    blocks: (has) => [
      ...(has("meta-pixel") ? [list("Meta Pixel", [["Agreed events", "The actions that matter, named consistently."], ["Consent", "The pixel loads according to the visitor's choice where required."], ["Testing", "Events checked in Meta's tools before campaigns rely on them."]])] : []),
      ...(has("meta-capi") ? [list("Conversions API", [["Server events", "Sent alongside browser events."], ["Deduplication", "A shared event id stops double counting."], ["Data care", "Only agreed fields are sent."]])] : []),
      campaign,
    ],
  },
  "analytics-tracking": {
    seoTitle: "Conversion Tracking and Attribution", description: "Conversion tracking and attribution with agreed events you can check.",
    related: [svc("paid-advertising"), svc("meta-pixel-capi")],
    blocks: (has) => [
      ...(has("conversion-tracking") ? [list("Conversion tracking and attribution", [["Define conversions", "Which actions count, agreed in writing."], ["Keep the source", "Campaign details stay with the enquiry."], ["Reconcile", "Reported conversions compared with real records."]]), text("Limits of attribution", ["Consent choices, blockers and several devices mean attribution is an estimate, not an exact count."])] : []),
      ...(has("ga4") ? [list("Google Analytics 4", [["Events", "An agreed event plan."], ["Checks", "Verified before reports are trusted."]])] : []),
      ...(has("gtm") ? [list("Google Tag Manager", [["Container", "Named and documented tags."], ["Access", "The container stays in your account."]])] : []),
      campaign,
    ],
  },
};

/** One page per slug, built only from the services that may be shown on it. */
export const services: Entry[] = Object.entries(content).map(([slug, page]) => {
  const live = pageLive(slug);
  const all = serviceRecords.filter((r) => r.slug === slug);
  const members = live ? visibleMembers(slug) : all;
  const has = (id: string) => members.some((r) => r.id === id);
  // A combined page is named after what it actually covers.
  const lead = members.find((r) => !r.anchor) ?? all[0]!;
  const primaries = members.filter((r) => !r.anchor);
  const title = primaries.length === 1 ? lead.title : slug === "meta-pixel-capi" ? "Meta Pixel and Conversions API" : slug === "analytics-tracking" ? "Analytics and conversion tracking" : lead.title;
  return {
    kind: "service", path: `/services/${slug}`, updatedAt, status: live ? "published" : "draft",
    label: title, title, summary: lead.summary,
    eyebrow: categories.find((c) => c.id === lead.category)!.title,
    productNames: page.productNames || slug === "meta-pixel-capi",
    serviceKey: page.serviceKey ?? slug, parent: page.parent, related: page.related,
    seo: { title: page.seoTitle, description: page.description },
    inDevelopment: members.every(inDevelopment),
    noSitemap: !all.some((r) => r.show.sitemap),
    blocks: page.blocks(has),
  };
});

export type ConditionalBlock = Block & {
  requiresServiceKey?: string;
  requiresPlatformKey?: string;
  dynamicErpSectors?: boolean;
};

export type ServiceSeedDef = {
  slug: string;
  path: string;
  categoryId: string;
  title: string;
  combinedTitle: string | null;
  label: string;
  summary: string;
  eyebrow: string;
  serviceKey: string;
  parent?: string;
  related: string[];
  seoTitle: string;
  seoDescription: string;
  inDevelopmentDefault: boolean;
  noSitemap: boolean;
  productNames: boolean;
  updatedAt: string;
  blocks: ConditionalBlock[];
};

const COMBINED_TITLES: Record<string, string> = {
  "meta-pixel-capi": "Meta Pixel and Conversions API",
  "analytics-tracking": "Analytics and conversion tracking",
};

export function getServiceSeedDefs(): ServiceSeedDef[] {
  return Object.entries(content).map(([slug, page]) => {
    const all = serviceRecords.filter((r) => r.slug === slug);
    const lead = all.find((r) => !r.anchor) ?? all[0]!;
    const fullBlocks: ConditionalBlock[] = [];

    if (slug === "ipaas-implementation") {
      fullBlocks.push({
        type: "text",
        heading: "Platforms",
        body: ["We have hands-on experience building workflows with Zapier."],
        requiresPlatformKey: "zapier",
      });
      fullBlocks.push(...page.blocks(() => false).filter((b) => b.heading !== "Platforms"));
    } else if (slug === "workflow-automation") {
      for (const b of page.blocks(() => true)) {
        fullBlocks.push(b.id === "whatsapp-automation" ? { ...b, requiresServiceKey: "whatsapp-automation" } : b);
      }
    } else if (slug === "erp-solutions") {
      fullBlocks.push({ type: "list", heading: "ERP modules", items: [], dynamicErpSectors: true });
      fullBlocks.push(build);
    } else if (slug === "web-development") {
      fullBlocks.push(
        list("Problems it solves", [["Enquiries go nowhere", "A form sends an email that nobody tracks."], ["Slow or awkward on phones", "Visitors leave before reading."], ["Hard to update", "Small changes wait on a developer."]]),
        list("Business and custom websites", [["Business websites", "Pages built around what visitors need to find."], ["Custom development", "Features and layouts that a template cannot cover."], ["Forms into your CRM", "Each enquiry arrives as a record with its source."], ["Accessibility and speed", "Keyboard use, contrast and light pages from the start."]], "custom-websites"),
        { ...text("Next.js development", ["Suited to sites that need speed, custom features or a close link to other systems. Content editing is agreed at the start."], "nextjs"), requiresPlatformKey: "nextjs" },
        { ...text("WordPress development", ["Suited to sites your own team will edit often. Themes and plugins are kept few, so updates stay manageable."], "wordpress"), requiresPlatformKey: "wordpress" },
        { ...list("Website redesign and optimization", [["Review first", "What works, what is slow and which pages people and search engines use."], ["Keep what counts", "Existing addresses are kept or redirected so links keep working."], ["Faster and clearer", "Images, scripts and page structure reworked."]], "redesign"), requiresServiceKey: "website-redesign" },
        design,
        faq(["Will our team be able to edit it?", "That is agreed at the start, because it decides how the site is built."], ["Next.js or WordPress?", "It depends on who edits the site and what it must connect to. We will recommend one and say why."]),
      );
    } else if (slug === "digital-marketing") {
      for (const b of page.blocks(() => true)) {
        if (b.id === "content-marketing") fullBlocks.push({ ...b, requiresServiceKey: "content-marketing" });
        else if (b.id === "email-marketing") fullBlocks.push({ ...b, requiresServiceKey: "email-marketing" });
        else if (b.id === "cro") fullBlocks.push({ ...b, requiresServiceKey: "cro" });
        else fullBlocks.push(b);
      }
    } else if (slug === "seo") {
      for (const b of page.blocks(() => true)) {
        if (b.id === "local-seo") fullBlocks.push({ ...b, requiresServiceKey: "local-seo" });
        else if (b.id === "keyword-research") fullBlocks.push({ ...b, requiresServiceKey: "keyword-research" });
        else fullBlocks.push(b);
      }
    } else if (slug === "paid-advertising") {
      for (const b of page.blocks(() => true)) {
        if (b.id === "lead-generation") fullBlocks.push({ ...b, requiresServiceKey: "lead-generation" });
        else fullBlocks.push(b);
      }
    } else if (slug === "meta-pixel-capi") {
      for (const b of page.blocks(() => true)) {
        if (b.heading === "Meta Pixel") fullBlocks.push({ ...b, requiresServiceKey: "meta-pixel" });
        else if (b.heading === "Conversions API") fullBlocks.push({ ...b, requiresServiceKey: "meta-capi" });
        else fullBlocks.push(b);
      }
    } else if (slug === "analytics-tracking") {
      for (const b of page.blocks(() => true)) {
        if (b.heading === "Conversion tracking and attribution" || b.heading === "Limits of attribution") {
          fullBlocks.push({ ...b, requiresServiceKey: "conversion-tracking" });
        } else if (b.heading === "Google Analytics 4") fullBlocks.push({ ...b, requiresServiceKey: "ga4" });
        else if (b.heading === "Google Tag Manager") fullBlocks.push({ ...b, requiresServiceKey: "gtm" });
        else fullBlocks.push(b);
      }
    } else {
      fullBlocks.push(...page.blocks(() => true));
    }

    return {
      slug,
      path: `/services/${slug}`,
      categoryId: lead.category,
      title: lead.title,
      combinedTitle: COMBINED_TITLES[slug] ?? null,
      label: lead.title,
      summary: lead.summary,
      eyebrow: categories.find((c) => c.id === lead.category)!.title,
      serviceKey: page.serviceKey ?? slug,
      parent: page.parent,
      related: page.related,
      seoTitle: page.seoTitle,
      seoDescription: page.description,
      inDevelopmentDefault: all.every((r) => Boolean(r.inDevelopment)),
      noSitemap: !all.some((r) => r.show.sitemap),
      productNames: Boolean(page.productNames || slug === "meta-pixel-capi"),
      updatedAt,
      blocks: fullBlocks,
    };
  });
}
