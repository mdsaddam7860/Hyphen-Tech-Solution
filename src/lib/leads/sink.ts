import "server-only";
import { randomUUID } from "node:crypto";
import type { LeadSink } from "./types";
import { resendSink } from "./resend";

/** Returns null when nothing can deliver, so the form never claims to have sent anything. */
export function getLeadSink(): LeadSink | null {
  const production = process.env.SITE_ENV === "production";
  if (!production && process.env.LEAD_SINK === "console") {
    return { async submit(lead) { console.info(`[lead:test] service=${lead.service} country=${lead.country} (personal data not logged)`); } };
  }
  const { RESEND_API_KEY: key, ENQUIRY_TO: to, ENQUIRY_FROM: from } = process.env;
  if (!key || !to || !from) return null;
  // The URL override exists for tests against a mock server and is ignored in production.
  const url = (!production && process.env.RESEND_API_URL) || "https://api.resend.com/emails";
  return resendSink({ key, to, from, url, newKey: randomUUID });
}
