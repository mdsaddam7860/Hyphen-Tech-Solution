const DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Kolkata",
});

function toValidDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Deterministic across Node SSR and browser locales (e.g. "29 Dec 2026"). */
export function formatDate(value: string | Date | null | undefined): string {
  const d = toValidDate(value);
  return d ? DATE_FORMATTER.format(d) : "—";
}

/** Deterministic across Node SSR and browser locales (e.g. "29 Dec 2026, 22:33 IST"). */
export function formatDateTime(value: string | Date | null | undefined): string {
  const d = toValidDate(value);
  return d ? `${DATE_TIME_FORMATTER.format(d)} IST` : "—";
}
