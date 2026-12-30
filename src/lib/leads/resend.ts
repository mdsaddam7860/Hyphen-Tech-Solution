import "server-only";
import type { Lead, LeadSink } from "./types";

type Config = { key: string; to: string; from: string; url: string; newKey: () => string };

const oneLine = (value: string) => value.replace(/[\r\n]+/g, " ").trim();

export function emailFor(lead: Lead, config: Pick<Config, "to" | "from">) {
  const rows: [string, string][] = [
    ["Name", lead.name],
    ["Business email", lead.email],
    ["Company", lead.company],
    ["Country", lead.country],
    ["Service", lead.service],
    ["Systems", lead.systems.join(", ")],
    ["Phone", lead.phone],
    ["Page", lead.sourcePage],
    ["Campaign", [lead.utm.source, lead.utm.medium, lead.utm.campaign].filter(Boolean).join(" / ")],
    ["Consent", `Given ${lead.consentAt} (wording ${lead.consentTextVersion})`],
  ];
  return {
    from: config.from,
    to: [config.to],
    reply_to: lead.email,
    subject: oneLine(`Website enquiry: ${lead.service} - ${lead.company}`).slice(0, 180),
    // Plain text only, so nothing a visitor types is ever rendered as markup.
    text: `${rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${oneLine(v)}`).join("\n")}\n\nMessage:\n${lead.message}\n`,
  };
}

/**
 * Delivers one enquiry by email. Resolves only when Resend has accepted it.
 * One retry, with the same idempotency key, so a lost response cannot send twice.
 */
export function resendSink(config: Config): LeadSink {
  return {
    async submit(lead) {
      const body = JSON.stringify(emailFor(lead, config));
      const headers = { Authorization: `Bearer ${config.key}`, "Content-Type": "application/json", "Idempotency-Key": `enquiry-${config.newKey()}` };
      let problem = "no response";
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const res = await fetch(config.url, { method: "POST", headers, body, signal: AbortSignal.timeout(8000), cache: "no-store" });
          if (res.ok) return;
          problem = `HTTP ${res.status}`;
          if (res.status < 500) break;
        } catch (error) {
          problem = error instanceof Error ? error.name : "network error";
        }
      }
      // Status only. Never log the key or anything the visitor typed.
      console.error(`[enquiry] delivery failed: ${problem}`);
      throw new Error("Enquiry delivery failed");
    },
  };
}
