/** Nobody completes the form this quickly. */
const MIN_FILL_MS = 3000;

/** Stamped into the form when the page is requested. */
export const renderStamp = () => String(Date.now());

/** Honeypot plus a minimum fill time. Both stop simple bots only; the rate limit caps the rest. */
export function isSpam(form: FormData, now = Date.now()): boolean {
  if (String(form.get("website") ?? "") !== "") return true;
  const rendered = Number(form.get("rendered_at"));
  return !Number.isFinite(rendered) || rendered <= 0 || now - rendered < MIN_FILL_MS;
}
