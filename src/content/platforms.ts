import type { Entry } from "./types";

export const platforms: Entry[] = [
  {
    kind: "platform", path: "/platforms/zapier", label: "Zapier", title: "Zapier implementation", status: "draft", platforms: ["zapier"], updatedAt: "2026-12-27",
    serviceKey: "workflow-automation", summary: "Draft for the second release.", seo: { title: "Zapier Implementation", description: "Draft." },
    related: ["/services/ipaas-implementation", "/services/workflow-automation"],
    blocks: [
      { type: "list", heading: "When it fits", items: [{ title: "Good fit", text: "Modest volume and simple branching." }, { title: "Poor fit", text: "Heavy matching logic or very high task counts." }] },
      { type: "list", heading: "Errors and limits", items: [{ title: "Replay", text: "Failed tasks are reviewed and replayed on a routine." }] },
    ],
  },
];
