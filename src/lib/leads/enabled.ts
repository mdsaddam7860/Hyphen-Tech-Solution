import "server-only";
import { isLivePath } from "@/lib/content";
import { isDbConfigured } from "@/server/db/prisma";
import { getLeadSink } from "./sink";

/**
 * In production the form needs all three: the owner's switch, a published
 * privacy policy (with no [CONFIRM: ...] placeholders), and a configured
 * destination (DB outbox or Resend). ENQUIRY_FORM_TEST does nothing in production.
 */
export async function enquiryFormEnabled(): Promise<boolean> {
  const hasDestination = Boolean(getLeadSink()) || isDbConfigured();
  if (!hasDestination) return false;
  if (process.env.SITE_ENV !== "production") return process.env.ENQUIRY_FORM_TEST === "1";
  return process.env.ENQUIRY_FORM_ENABLED === "1" && (await isLivePath("/privacy-policy"));
}
