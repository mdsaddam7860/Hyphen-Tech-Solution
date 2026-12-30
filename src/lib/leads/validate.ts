import { getCountries, serviceOptions, systemOptions } from "@/content/enquiry";

export type Values = { name: string; email: string; company: string; country: string; service: string; message: string; phone: string; systems: string[]; consent: boolean };
export type Errors = Partial<Record<"name" | "email" | "company" | "country" | "service" | "message" | "phone" | "consent", string>>;

const limits = { name: 100, email: 200, company: 150, message: 4000, phone: 30 };

export async function readValues(form: FormData): Promise<Values> {
  const get = (k: string) => String(form.get(k) ?? "").trim();
  const allowedSystems = await systemOptions();
  return {
    name: get("name"),
    email: get("email"),
    company: get("company"),
    country: get("country"),
    service: get("service"),
    message: get("message"),
    phone: get("phone"),
    systems: form.getAll("systems").map(String).filter((s) => allowedSystems.includes(s)),
    consent: form.get("consent") === "on",
  };
}

export async function validate(v: Values): Promise<Errors> {
  const [allowedCountries, allowedServices] = await Promise.all([getCountries(), serviceOptions()]);
  const e: Errors = {};
  if (!v.name) e.name = "Enter your name";
  if (!/^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:"]{2,}$/.test(v.email)) e.email = "Enter an email address like name@company.com";
  if (!v.company) e.company = "Enter your company name";
  if (!allowedCountries.includes(v.country)) e.country = "Select your country";
  if (!Object.hasOwn(allowedServices, v.service)) e.service = "Select what you are interested in";
  if (v.message.length < 10) e.message = "Describe the project in at least 10 characters";
  if (v.phone && !/^\+?[\d\s()-]{7,}$/.test(v.phone)) e.phone = "Enter a phone number with digits only, or leave it empty";
  if (!v.consent) e.consent = "Tick the box to agree to be contacted";
  for (const [key, max] of Object.entries(limits)) {
    const k = key as keyof typeof limits;
    if (v[k].length > max) e[k] = `Keep this under ${max} characters`;
  }
  return e;
}
