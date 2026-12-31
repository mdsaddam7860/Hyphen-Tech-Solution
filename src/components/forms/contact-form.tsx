"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  readAttributionFromBrowser,
  resolveContactAttribution,
} from "@/lib/attribution/storage";
import { type FormState, submitEnquiry } from "@/app/(site)/contact/actions";
import { errorProps, Field, TextField } from "./field";

type Props = {
  initial: FormState;
  services: { value: string; label: string }[];
  systems: string[];
  countries: string[];
  hidden: Record<string, string>;
  email: string;
  whatsapp: string;
  phones: { display: string; href: string }[];
  enabled: boolean;
  privacyHref?: string;
};

export function ContactForm({
  initial,
  services,
  systems,
  countries,
  hidden,
  email,
  whatsapp,
  phones,
  enabled,
  privacyHref,
}: Props) {
  const { utm_source, utm_medium, utm_campaign, source_page } = hidden;
  const [state, action, pending] = useActionState(submitEnquiry, initial);
  const summary = useRef<HTMLDivElement>(null);
  const { values: v, errors } = state;
  const [effectiveHidden, setEffectiveHidden] =
    useState<Record<string, string>>(hidden);

  useEffect(() => {
    const stored = readAttributionFromBrowser();
    const resolved = resolveContactAttribution(stored, {
      utm_source,
      utm_medium,
      utm_campaign,
      sourcePage: source_page,
    });
    const id = requestAnimationFrame(() => {
      setEffectiveHidden((prev) => ({
        ...prev,
        utm_source: resolved.utm_source,
        utm_medium: resolved.utm_medium,
        utm_campaign: resolved.utm_campaign,
        source_page: resolved.source_page,
      }));
    });
    return () => cancelAnimationFrame(id);
  }, [utm_source, utm_medium, utm_campaign, source_page]);

  const problems = Object.entries(errors);
  const lastTrackedAttempt = useRef<number>(0);

  useEffect(() => {
    if (!state.attempt || state.attempt === lastTrackedAttempt.current) return;

    const hasErrors = Object.keys(state.errors ?? {}).length > 0;
    const referenceCode = (state as FormState & { referenceCode?: string })
      .referenceCode;

    if (hasErrors || !referenceCode) return;

    lastTrackedAttempt.current = state.attempt;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: "generate_lead",
      event_id: referenceCode,
      lead_source: "book_a_consultation",
    });
  }, [state]);

  return (
    // The key remounts the fields after each attempt so typed values are restored.
    <form
      key={state.attempt}
      action={action}
      noValidate
      className="card flex flex-col gap-4"
    >
      {!enabled ? (
        <p id="form-off" className="rounded border-2 border-line-strong p-4">
          <strong>Online enquiries are not switched on yet.</strong> Please{" "}
          <a className="underline" href={`mailto:${email}`}>
            email us
          </a>
          ,{" "}
          <a
            className="underline"
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
          >
            use WhatsApp
          </a>{" "}
          or call{" "}
          {phones.map((p, i) => (
            <span key={p.href}>
              {i ? " or " : ""}
              <a className="underline" href={p.href}>
                {p.display}
              </a>
            </span>
          ))}
          .
        </p>
      ) : null}
      {problems.length || state.failure ? (
        <div
          ref={summary}
          tabIndex={-1}
          role="alert"
          className="rounded border-2 border-error p-4 text-error"
        >
          {state.failure ? (
            <p>
              <strong>{state.failure}</strong> Your text is still here. Please{" "}
              <a className="!text-error" href={`mailto:${email}`}>
                email us
              </a>{" "}
              or{" "}
              <a
                className="text-error!"
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
              >
                use WhatsApp
              </a>
              .
            </p>
          ) : (
            <>
              <p className="font-semibold">
                Please fix{" "}
                {problems.length === 1
                  ? "1 field"
                  : `${problems.length} fields`}
              </p>
              <ul className="list-disc pl-5">
                {problems.map(([id, text]) => (
                  <li key={id}>
                    <a className="!text-error" href={`#${id}`}>
                      {text}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : null}

      <fieldset
        disabled={!enabled}
        aria-describedby={enabled ? undefined : "form-off"}
        className="flex min-w-0 flex-col gap-4"
      >
        <legend className="sr-only">Enquiry form</legend>
        {Object.entries(effectiveHidden).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}

        <TextField
          id="name"
          label="Name"
          autoComplete="name"
          required
          defaultValue={v.name}
          error={errors.name}
        />
        <TextField
          id="email"
          label="Business email"
          type="email"
          autoComplete="email"
          required
          defaultValue={v.email}
          error={errors.email}
        />
        <TextField
          id="company"
          label="Company"
          autoComplete="organization"
          required
          defaultValue={v.company}
          error={errors.company}
        />
        <Field id="country" label="Country" error={errors.country}>
          <select
            className="input"
            {...errorProps("country", errors.country)}
            required
            defaultValue={v.country}
            autoComplete="country-name"
          >
            <option value="">Select country</option>
            {countries.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field id="service" label="Service interest" error={errors.service}>
          <select
            className="input"
            {...errorProps("service", errors.service)}
            required
            defaultValue={v.service}
          >
            <option value="">Select a service</option>
            {services.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <fieldset>
          <legend className="text-[0.9375rem] font-semibold">
            Systems to connect (optional)
          </legend>
          <div className="grid [grid-template-columns:repeat(auto-fit,minmax(140px,1fr))]">
            {systems.map((s) => (
              <label key={s} className="tap gap-2">
                <input
                  type="checkbox"
                  name="systems"
                  value={s}
                  defaultChecked={v.systems.includes(s)}
                  className="size-5 accent-teal"
                />
                {s}
              </label>
            ))}
          </div>
        </fieldset>
        <Field id="message" label="Project description" error={errors.message}>
          <textarea
            className="input"
            rows={5}
            required
            maxLength={4000}
            defaultValue={v.message}
            {...errorProps("message", errors.message)}
          />
        </Field>
        <TextField
          id="phone"
          label="Phone or WhatsApp (optional)"
          type="tel"
          autoComplete="tel"
          defaultValue={v.phone}
          error={errors.phone}
        />

        <div>
          <label
            htmlFor="consent"
            className="flex min-h-11 cursor-pointer items-start gap-3 text-[0.9375rem]"
          >
            <input
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-teal"
              defaultChecked={v.consent}
              required
              {...errorProps("consent", errors.consent)}
            />
            <span>I agree to be contacted about this enquiry.</span>
          </label>
          {errors.consent ? (
            <p id="consent-error" className="text-sm text-error">
              {errors.consent}
            </p>
          ) : null}
          {privacyHref ? (
            <p className="text-sm text-muted">
              How we handle your details:{" "}
              <a className="underline" href={privacyHref}>
                Privacy Policy
              </a>
              .
            </p>
          ) : null}
        </div>

        {/* Honeypot: hidden from people, filled by naive bots. */}
        <div className="absolute -left-[9999px]" aria-hidden="true">
          <label>
            Website
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={!enabled}
          className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-60"
          aria-busy={pending}
          aria-disabled={pending}
          onClick={(e) => {
            if (pending) e.preventDefault();
          }}
        >
          {pending ? (
            <span
              aria-hidden="true"
              className="mr-2 size-4 animate-spin rounded-full border-2 border-white border-t-transparent"
            />
          ) : null}
          Send enquiry
        </button>
        <p role="status" className="sr-only">
          {pending ? "Sending your enquiry" : ""}
        </p>
      </fieldset>
    </form>
  );
}
