"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getConsentTextVersion } from "@/content/enquiry";
import { enquiryFormEnabled } from "@/lib/leads/enabled";
import { allowPersistent } from "@/lib/leads/rate-limit";
import { getLeadSink } from "@/lib/leads/sink";
import { isSpam } from "@/lib/leads/spam";
import { type Errors, readValues, validate, type Values } from "@/lib/leads/validate";
import { isDbConfigured } from "@/server/db/prisma";
import { persistLeadWithOutbox } from "@/server/leads/outbox";

export type FormState = { attempt: number; values: Values; errors: Errors; failure?: string };

export async function submitEnquiry(prev: FormState, form: FormData): Promise<FormState> {
  const values = await readValues(form);
  const base = { attempt: prev.attempt + 1, values };
  if (isSpam(form)) return { ...base, errors: {}, failure: "Your enquiry was not sent." };

  const errors = await validate(values);
  if (Object.keys(errors).length) return { ...base, errors };

  // Server-side refusal: a crafted request cannot get past disabled fields.
  const enabled = await enquiryFormEnabled();
  const useDbOutbox = isDbConfigured();
  const fallbackSink = !useDbOutbox ? getLeadSink() : null;
  if (!enabled || (!useDbOutbox && !fallbackSink)) {
    return { ...base, errors: {}, failure: "Online sending is not switched on yet, so your enquiry was not sent." };
  }

  // X-Real-IP is set by nginx reverse proxy; app listens on localhost.
  const visitorIp = (await headers()).get("x-real-ip") ?? "unknown";
  if (!(await allowPersistent(visitorIp))) {
    return { ...base, errors: {}, failure: "Too many enquiries in a short time, so this one was not sent." };
  }

  try {
    const get = (k: string) => String(form.get(k) ?? "").slice(0, 200);
    const consentTextVersion = await getConsentTextVersion();
    const { name, email, company, country, service, systems, message, phone } = values;
    const payload = {
      name,
      email,
      company,
      country,
      service,
      systems,
      message,
      phone,
      consentAt: new Date().toISOString(),
      consentTextVersion,
      sourcePage: get("source_page"),
      utm: { source: get("utm_source"), medium: get("utm_medium"), campaign: get("utm_campaign") },
    };

    if (useDbOutbox) {
      // Persists Lead + Outbox jobs BEFORE calling Resend or HubSpot.
      // Temporary email/HubSpot outages do NOT fail the visitor's submission.
      await persistLeadWithOutbox(payload, visitorIp);
    } else {
      await fallbackSink!.submit(payload);
    }
  } catch {
    return { ...base, errors: {}, failure: "Your enquiry was not sent." };
  }
  redirect("/contact/thank-you");
}
