import "server-only";
import type { Lead as LeadPayload } from "@/lib/leads/types";

export type TwentyHealthStatus =
  | "DISABLED"
  | "CONNECTED"
  | "AUTH_FAILED"
  | "UNAVAILABLE"
  | "MISCONFIGURED";

export type TwentyPerson = {
  id: string;
  name?: { firstName?: string | null; lastName?: string | null } | null;
  emails?: { primaryEmail?: string | null } | null;
  phones?: { primaryPhoneNumber?: string | null } | null;
  companyId?: string | null;
};

export type TwentyCompany = {
  id: string;
  name?: string | null;
  domainName?: { primaryLinkUrl?: string | null; primaryLinkLabel?: string | null } | null;
};

export type TwentyOpportunity = {
  id: string;
  name?: string | null;
  stage?: string | null;
  companyId?: string | null;
  pointOfContactId?: string | null;
};

export type TwentyHealthCheckResult = {
  status: TwentyHealthStatus;
  configured: boolean;
  enabled: boolean;
  reachable: boolean;
  authenticated: boolean;
  objectsAccessible: boolean;
  message: string;
  checkedAt: string;
};

export type TwentyLeadSyncInput = LeadPayload & {
  leadId: string;
  referenceCode: string;
  idempotencyKey: string;
  website?: string;
  amount?: number | null;
};

export type TwentyLeadSyncResult =
  | {
      ok: true;
      personId: string;
      companyId: string | null;
      opportunityId: string | null;
      reusedPerson: boolean;
      reusedCompany: boolean;
      reusedOpportunity: boolean;
      httpStatus: number;
    }
  | {
      ok: false;
      httpStatus: number | null;
      errorSummary: string;
      retryable: boolean;
      code: "DISABLED" | "AUTH_FAILED" | "VALIDATION_ERROR" | "RATE_LIMITED" | "UNAVAILABLE" | "MISCONFIGURED";
      partialIds?: { personId?: string | null; companyId?: string | null; opportunityId?: string | null };
    };

export type TwentyClientConfig = {
  baseUrl: string;
  apiKey: string;
  enabled: boolean;
  opportunityStage?: string;
  timeoutMs?: number;
  maxRetries?: number;
  baseBackoffMs?: number;
};

export class TwentyApiError extends Error {
  readonly status: number;
  readonly retryable: boolean;
  readonly code: "AUTH_FAILED" | "VALIDATION_ERROR" | "RATE_LIMITED" | "UNAVAILABLE";
  readonly retryAfterMs?: number;

  constructor(
    status: number,
    message: string,
    code: "AUTH_FAILED" | "VALIDATION_ERROR" | "RATE_LIMITED" | "UNAVAILABLE",
    retryable: boolean,
    retryAfterMs?: number,
  ) {
    super(message);
    this.name = "TwentyApiError";
    this.status = status;
    this.code = code;
    this.retryable = retryable;
    this.retryAfterMs = retryAfterMs;
  }
}

function isTruthyFlag(raw: string | undefined): boolean {
  if (!raw) return false;
  const v = raw.trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes" || v === "on";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const trimmed = fullName.trim().replace(/\s+/g, " ");
  if (!trimmed) return { firstName: "Enquiry", lastName: "Contact" };
  const parts = trimmed.split(" ");
  if (parts.length === 1) return { firstName: parts[0]!, lastName: "-" };
  return { firstName: parts[0]!, lastName: parts.slice(1).join(" ") };
}

export function normalizeTwentyPhone(rawPhone: string | undefined, country?: string): string | undefined {
  const trimmed = rawPhone?.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("+")) {
    const digits = trimmed.replace(/[^\d]/g, "");
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : undefined;
  }
  const digits = trimmed.replace(/[^\d]/g, "");
  if (country?.trim().toLowerCase() === "india" && digits.length === 10) return `+91${digits}`;
  if (digits.length >= 10 && digits.length <= 15) return `+${digits}`;
  return undefined;
}

export async function getTwentyRuntimeConfig(): Promise<{
  baseUrl: string;
  apiKey: string | null;
  enabled: boolean;
  opportunityStage: string;
  source: "env" | "db" | "none";
}> {
  const baseUrl = (process.env.TWENTY_BASE_URL?.trim() || "http://localhost:3001").replace(/\/+$/, "");
  const enabled = isTruthyFlag(process.env.TWENTY_ENABLED);
  const opportunityStage = process.env.TWENTY_OPPORTUNITY_STAGE?.trim() || "NEW";

  const envKey = process.env.TWENTY_API_KEY?.trim();
  if (envKey) return { baseUrl, apiKey: envKey, enabled, opportunityStage, source: "env" };

  if (process.env.DATABASE_URL) {
    try {
      const { prisma } = await import("@/server/db/prisma");
      const { decryptSecret } = await import("@/server/security/crypto");
      const row = await prisma.siteSetting.findUnique({ where: { key: "secret.twenty_api_key" } });
      if (row?.isSecret && row.encryptedValue) {
        return { baseUrl, apiKey: decryptSecret(row.encryptedValue), enabled, opportunityStage, source: "db" };
      }
    } catch {
      // Ignore DB probe errors
    }
  }
  return { baseUrl, apiKey: null, enabled, opportunityStage, source: "none" };
}

function sanitizeLogMessage(msg: string): string {
  return msg.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]").slice(0, 300);
}

function logTwenty(level: "info" | "warn" | "error", event: string, meta: Record<string, unknown>): void {
  const safeMeta = Object.fromEntries(
    Object.entries(meta).filter(([k]) => !/key|token|secret|authorization|email|phone/i.test(k)),
  );
  const line = `[twenty-crm] ${event} ${JSON.stringify(safeMeta)}`;
  if (level === "error") console.error(sanitizeLogMessage(line));
  else if (level === "warn") console.warn(sanitizeLogMessage(line));
  else console.info(sanitizeLogMessage(line));
}

type RestListEnvelope<T> = {
  data?: T[] | { people?: T[]; companies?: T[]; opportunities?: T[]; edges?: { node?: T }[] };
  pageInfo?: { hasNextPage?: boolean; endCursor?: string | null };
};

type RestSingleEnvelope<T> = {
  id?: string;
  data?: (T & {
    id?: string;
    createPerson?: T;
    createCompany?: T;
    createOpportunity?: T;
    updatePerson?: T;
    updateCompany?: T;
    updateOpportunity?: T;
  }) | null;
};

function extractSingleRecord<T extends { id?: string }>(
  raw: RestSingleEnvelope<T>,
  wrapperKey: "createPerson" | "createCompany" | "createOpportunity" | "updatePerson" | "updateCompany" | "updateOpportunity",
): T | null {
  const d = raw.data;
  if (d && typeof d === "object") {
    const wrapped = d[wrapperKey];
    if (wrapped && typeof wrapped === "object" && wrapped.id) return wrapped;
    if (d.id) return d as T;
  }
  if (raw.id) return raw as unknown as T;
  return null;
}

export class TwentyCrmClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseBackoffMs: number;

  constructor(cfg: TwentyClientConfig) {
    if (!cfg.baseUrl.trim()) throw new Error("TWENTY_BASE_URL is required.");
    if (!cfg.apiKey.trim()) throw new Error("TWENTY_API_KEY is required.");
    this.baseUrl = cfg.baseUrl.trim().replace(/\/+$/, "");
    this.apiKey = cfg.apiKey.trim();
    this.timeoutMs = cfg.timeoutMs ?? 8000;
    this.maxRetries = cfg.maxRetries ?? 3;
    this.baseBackoffMs = cfg.baseBackoffMs ?? 250;
  }

  private async requestJson<T>(
    method: "GET" | "POST" | "PATCH",
    path: string,
    body?: unknown,
    query?: Record<string, string | number | undefined>,
  ): Promise<{ data: T; status: number }> {
    const url = new URL(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`);
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
      }
    }

    let attempt = 0;
    while (true) {
      attempt++;
      try {
        const res = await fetch(url.toString(), {
          method,
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: body !== undefined ? JSON.stringify(body) : undefined,
          signal: AbortSignal.timeout(this.timeoutMs),
          cache: "no-store",
        });

        if (res.ok) {
          const parsed = (await res.json().catch(() => ({}))) as T;
          return { data: parsed, status: res.status };
        }

        const retryAfterHeader = res.headers.get("retry-after");
        const retryAfterMs = retryAfterHeader
          ? Math.min(30_000, Math.max(250, Number(retryAfterHeader) * 1000 || 1000))
          : undefined;

        if (res.status === 401 || res.status === 403) {
          throw new TwentyApiError(res.status, `Twenty CRM auth failed (HTTP ${res.status})`, "AUTH_FAILED", false);
        }
        if (res.status === 429) {
          if (attempt <= this.maxRetries) {
            const delay = retryAfterMs ?? this.baseBackoffMs * 2 ** (attempt - 1);
            logTwenty("warn", "rate_limited_retry", { path, attempt, status: 429, delayMs: delay });
            await sleep(delay);
            continue;
          }
          throw new TwentyApiError(429, "Twenty CRM rate limit exceeded", "RATE_LIMITED", true, retryAfterMs);
        }
        if (res.status >= 500) {
          if (attempt <= this.maxRetries) {
            const delay = this.baseBackoffMs * 2 ** (attempt - 1);
            logTwenty("warn", "server_error_retry", { path, attempt, status: res.status, delayMs: delay });
            await sleep(delay);
            continue;
          }
          throw new TwentyApiError(res.status, `Twenty CRM server error (HTTP ${res.status})`, "UNAVAILABLE", true);
        }

        const errBody = (await res.json().catch(() => ({}))) as { messages?: string[]; message?: string; error?: string };
        const detail = errBody.messages?.join("; ") || errBody.message || errBody.error || "";
        logTwenty("warn", "validation_error", { path, status: res.status, detail: sanitizeLogMessage(detail) });
        throw new TwentyApiError(
          res.status,
          `Twenty CRM rejected request (HTTP ${res.status})${detail ? `: ${detail}` : ""}`,
          "VALIDATION_ERROR",
          false,
        );
      } catch (err) {
        if (err instanceof TwentyApiError) throw err;
        if (attempt <= this.maxRetries) {
          const delay = this.baseBackoffMs * 2 ** (attempt - 1);
          logTwenty("warn", "network_retry", { path, attempt, delayMs: delay });
          await sleep(delay);
          continue;
        }
        throw new TwentyApiError(0, "Twenty CRM unreachable or timed out", "UNAVAILABLE", true);
      }
    }
  }

  async listPaginated<T>(
    resourcePath: string,
    params: Record<string, string | number | undefined> = {},
    maxPages = 20,
  ): Promise<T[]> {
    const out: T[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < maxPages; page++) {
      const res = await this.requestJson<RestListEnvelope<T>>("GET", resourcePath, undefined, {
        ...params,
        limit: params.limit ?? 50,
        ...(cursor ? { starting_after: cursor } : {}),
      });
      const rawData = res.data.data;
      const items: T[] = Array.isArray(rawData)
        ? rawData
        : rawData?.people ??
          rawData?.companies ??
          rawData?.opportunities ??
          (rawData?.edges ? rawData.edges.map((e) => e.node).filter((n): n is T => Boolean(n)) : []);
      out.push(...items);
      if (!res.data.pageInfo?.hasNextPage || !res.data.pageInfo.endCursor) break;
      cursor = res.data.pageInfo.endCursor;
    }
    return out;
  }

  async findPersonByEmail(email: string): Promise<TwentyPerson | null> {
    const normalized = email.trim().toLowerCase();
    const filtered = await this.listPaginated<TwentyPerson>(
      "/rest/people",
      { filter: `emails.primaryEmail[eq]:"${normalized}"`, limit: 10 },
      1,
    );
    const direct = filtered.find((p) => p.emails?.primaryEmail?.trim().toLowerCase() === normalized);
    if (direct) return direct;
    const people = await this.listPaginated<TwentyPerson>("/rest/people", { limit: 50 }, 20);
    return people.find((p) => p.emails?.primaryEmail?.trim().toLowerCase() === normalized) ?? null;
  }

  async createPerson(input: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    country?: string;
    companyId?: string | null;
  }): Promise<TwentyPerson> {
    const normalizedPhone = normalizeTwentyPhone(input.phone, input.country);
    const payload: Record<string, unknown> = {
      name: { firstName: input.firstName, lastName: input.lastName },
      emails: { primaryEmail: input.email.trim().toLowerCase() },
      ...(normalizedPhone ? { phones: { primaryPhoneNumber: normalizedPhone } } : {}),
      ...(input.companyId ? { companyId: input.companyId } : {}),
    };
    const res = await this.requestJson<RestSingleEnvelope<TwentyPerson>>("POST", "/rest/people", payload);
    const created = extractSingleRecord(res.data, "createPerson");
    if (!created?.id) throw new TwentyApiError(502, "Twenty CRM createPerson returned no id", "UNAVAILABLE", true);
    return created;
  }

  async updatePerson(
    id: string,
    input: Partial<{ firstName: string; lastName: string; phone: string; companyId: string | null }>,
  ): Promise<TwentyPerson> {
    const payload: Record<string, unknown> = {
      ...(input.firstName || input.lastName
        ? { name: { ...(input.firstName ? { firstName: input.firstName } : {}), ...(input.lastName ? { lastName: input.lastName } : {}) } }
        : {}),
      ...(input.phone !== undefined ? { phones: { primaryPhoneNumber: input.phone } } : {}),
      ...(input.companyId !== undefined ? { companyId: input.companyId } : {}),
    };
    const res = await this.requestJson<RestSingleEnvelope<TwentyPerson>>("PATCH", `/rest/people/${encodeURIComponent(id)}`, payload);
    const updated = extractSingleRecord(res.data, "updatePerson");
    if (!updated?.id) throw new TwentyApiError(502, "Twenty CRM updatePerson returned no id", "UNAVAILABLE", true);
    return updated;
  }

  async findCompanyByName(name: string): Promise<TwentyCompany | null> {
    const normalized = name.trim().toLowerCase();
    if (!normalized) return null;
    const filtered = await this.listPaginated<TwentyCompany>(
      "/rest/companies",
      { filter: `name[ilike]:"%${name.trim()}%"`, limit: 10 },
      1,
    );
    const direct = filtered.find((c) => c.name?.trim().toLowerCase() === normalized);
    if (direct) return direct;
    const companies = await this.listPaginated<TwentyCompany>("/rest/companies", { limit: 50 }, 20);
    return companies.find((c) => c.name?.trim().toLowerCase() === normalized) ?? null;
  }

  async createCompany(input: { name: string; websiteUrl?: string }): Promise<TwentyCompany> {
    const payload: Record<string, unknown> = {
      name: input.name.trim(),
      ...(input.websiteUrl ? { domainName: { primaryLinkUrl: input.websiteUrl, primaryLinkLabel: input.name.trim() } } : {}),
    };
    const res = await this.requestJson<RestSingleEnvelope<TwentyCompany>>("POST", "/rest/companies", payload);
    const created = extractSingleRecord(res.data, "createCompany");
    if (!created?.id) throw new TwentyApiError(502, "Twenty CRM createCompany returned no id", "UNAVAILABLE", true);
    return created;
  }

  async findOpportunityByReference(referenceCode: string): Promise<TwentyOpportunity | null> {
    const filtered = await this.listPaginated<TwentyOpportunity>(
      "/rest/opportunities",
      { filter: `name[ilike]:"%${referenceCode}%"`, limit: 10 },
      1,
    );
    const direct = filtered.find((o) => o.name?.includes(referenceCode));
    if (direct) return direct;
    const opps = await this.listPaginated<TwentyOpportunity>("/rest/opportunities", { limit: 50 }, 10);
    return opps.find((o) => o.name?.includes(referenceCode)) ?? null;
  }

  async createOpportunity(input: {
    name: string;
    stage: string;
    companyId?: string | null;
    pointOfContactId?: string | null;
  }): Promise<TwentyOpportunity> {
    const payload: Record<string, unknown> = {
      name: input.name.trim(),
      stage: input.stage,
      ...(input.companyId ? { companyId: input.companyId } : {}),
      ...(input.pointOfContactId ? { pointOfContactId: input.pointOfContactId } : {}),
    };
    const res = await this.requestJson<RestSingleEnvelope<TwentyOpportunity>>("POST", "/rest/opportunities", payload);
    const created = extractSingleRecord(res.data, "createOpportunity");
    if (!created?.id) throw new TwentyApiError(502, "Twenty CRM createOpportunity returned no id", "UNAVAILABLE", true);
    return created;
  }

  async updateOpportunity(
    id: string,
    input: Partial<{ name: string; stage: string; companyId: string | null; pointOfContactId: string | null }>,
  ): Promise<TwentyOpportunity> {
    const payload: Record<string, unknown> = {
      ...(input.name ? { name: input.name.trim() } : {}),
      ...(input.stage ? { stage: input.stage } : {}),
      ...(input.companyId !== undefined ? { companyId: input.companyId } : {}),
      ...(input.pointOfContactId !== undefined ? { pointOfContactId: input.pointOfContactId } : {}),
    };
    const res = await this.requestJson<RestSingleEnvelope<TwentyOpportunity>>("PATCH", `/rest/opportunities/${encodeURIComponent(id)}`, payload);
    const updated = extractSingleRecord(res.data, "updateOpportunity");
    if (!updated?.id) throw new TwentyApiError(502, "Twenty CRM updateOpportunity returned no id", "UNAVAILABLE", true);
    return updated;
  }

  async linkPersonToCompany(personId: string, companyId: string): Promise<void> {
    await this.updatePerson(personId, { companyId });
  }

  async linkOpportunityRelations(
    opportunityId: string,
    relations: { companyId?: string | null; pointOfContactId?: string | null },
  ): Promise<void> {
    await this.updateOpportunity(opportunityId, relations);
  }

  async probeObjects(): Promise<void> {
    await Promise.all([
      this.requestJson<unknown>("GET", "/rest/people", undefined, { limit: 1 }),
      this.requestJson<unknown>("GET", "/rest/companies", undefined, { limit: 1 }),
      this.requestJson<unknown>("GET", "/rest/opportunities", undefined, { limit: 1 }),
    ]);
  }
}

export async function checkTwentyHealth(overrideConfig?: TwentyClientConfig): Promise<TwentyHealthCheckResult> {
  const checkedAt = new Date().toISOString();
  const runtime = overrideConfig
    ? { baseUrl: overrideConfig.baseUrl, apiKey: overrideConfig.apiKey, enabled: overrideConfig.enabled, opportunityStage: overrideConfig.opportunityStage ?? "NEW" }
    : await getTwentyRuntimeConfig();

  const configured = Boolean(runtime.apiKey && runtime.baseUrl);
  if (!runtime.enabled) {
    return { status: "DISABLED", configured, enabled: false, reachable: false, authenticated: false, objectsAccessible: false, message: "TWENTY_ENABLED is false.", checkedAt };
  }
  if (!configured || !runtime.apiKey) {
    return { status: "MISCONFIGURED", configured: false, enabled: true, reachable: false, authenticated: false, objectsAccessible: false, message: "Missing TWENTY_BASE_URL or TWENTY_API_KEY.", checkedAt };
  }

  const client = new TwentyCrmClient({ baseUrl: runtime.baseUrl, apiKey: runtime.apiKey, enabled: true, timeoutMs: overrideConfig?.timeoutMs ?? 5000, maxRetries: overrideConfig?.maxRetries ?? 0 });
  try {
    await client.probeObjects();
    return { status: "CONNECTED", configured: true, enabled: true, reachable: true, authenticated: true, objectsAccessible: true, message: "Twenty CRM REST API reachable.", checkedAt };
  } catch (err) {
    if (err instanceof TwentyApiError && err.code === "AUTH_FAILED") {
      return { status: "AUTH_FAILED", configured: true, enabled: true, reachable: true, authenticated: false, objectsAccessible: false, message: "Twenty CRM rejected API key (HTTP 401/403).", checkedAt };
    }
    return { status: "UNAVAILABLE", configured: true, enabled: true, reachable: false, authenticated: false, objectsAccessible: false, message: err instanceof Error ? sanitizeLogMessage(err.message) : "Twenty CRM unreachable.", checkedAt };
  }
}

export async function syncEnquiryToTwentyCrm(
  input: TwentyLeadSyncInput,
  options: {
    client?: TwentyCrmClient;
    opportunityStage?: string;
    existingIds?: { personId?: string | null; companyId?: string | null; opportunityId?: string | null };
    onPartialProgress?: (ids: { personId?: string | null; companyId?: string | null; opportunityId?: string | null }) => Promise<void> | void;
  } = {},
): Promise<TwentyLeadSyncResult> {
  const runtime = await getTwentyRuntimeConfig();
  if (!options.client && !runtime.enabled) {
    return { ok: false, httpStatus: null, errorSummary: "Twenty CRM integration disabled (TWENTY_ENABLED=false)", retryable: false, code: "DISABLED" };
  }

  let client = options.client;
  if (!client) {
    if (!runtime.apiKey || !runtime.baseUrl) {
      return { ok: false, httpStatus: null, errorSummary: "Missing TWENTY_BASE_URL or TWENTY_API_KEY", retryable: false, code: "MISCONFIGURED" };
    }
    client = new TwentyCrmClient({ baseUrl: runtime.baseUrl, apiKey: runtime.apiKey, enabled: true });
  }

  const stage = options.opportunityStage || runtime.opportunityStage || "NEW";
  let companyId: string | null = options.existingIds?.companyId ?? null;
  let personId: string | null = options.existingIds?.personId ?? null;
  let opportunityId: string | null = options.existingIds?.opportunityId ?? null;
  let reusedCompany = false;
  let reusedPerson = false;
  let reusedOpportunity = false;

  try {
    const { firstName, lastName } = splitFullName(input.name);

    const companyName = input.company.trim();
    if (!companyId && companyName) {
      const existingCompany = await client.findCompanyByName(companyName);
      if (existingCompany) {
        companyId = existingCompany.id;
        reusedCompany = true;
      } else {
        const createdCompany = await client.createCompany({ name: companyName, websiteUrl: input.website?.trim() || undefined });
        companyId = createdCompany.id;
      }
      await options.onPartialProgress?.({ personId, companyId, opportunityId });
    }

    if (!personId) {
      const existingPerson = await client.findPersonByEmail(input.email);
      if (existingPerson) {
        personId = existingPerson.id;
        reusedPerson = true;
        // Preserve existing contact company association unless unassigned
        if (companyId && !existingPerson.companyId) {
          await client.linkPersonToCompany(personId, companyId);
        }
      } else {
        const createdPerson = await client.createPerson({
          firstName,
          lastName,
          email: input.email,
          phone: input.phone || undefined,
          country: input.country,
          companyId,
        });
        personId = createdPerson.id;
      }
      await options.onPartialProgress?.({ personId, companyId, opportunityId });
    } else if (companyId) {
      await client.linkPersonToCompany(personId, companyId);
    }

    if (!opportunityId) {
      const existingOpp = await client.findOpportunityByReference(input.referenceCode);
      if (existingOpp) {
        opportunityId = existingOpp.id;
        reusedOpportunity = true;
        await client.linkOpportunityRelations(opportunityId, { companyId, pointOfContactId: personId });
      } else {
        const oppName = `${companyName || input.name} — ${input.service} (${input.referenceCode})`;
        const opp = await client.createOpportunity({ name: oppName, stage, companyId, pointOfContactId: personId });
        opportunityId = opp.id;
      }
      await options.onPartialProgress?.({ personId, companyId, opportunityId });
    } else {
      reusedOpportunity = true;
      await client.linkOpportunityRelations(opportunityId, { companyId, pointOfContactId: personId });
    }

    logTwenty("info", "lead_synced", { referenceCode: input.referenceCode, reusedPerson, reusedCompany, reusedOpportunity });
    return { ok: true, personId, companyId, opportunityId, reusedPerson, reusedCompany, reusedOpportunity, httpStatus: 200 };
  } catch (err) {
    const partialIds = { personId, companyId, opportunityId };
    if (err instanceof TwentyApiError) {
      logTwenty("warn", "lead_sync_failed", { referenceCode: input.referenceCode, code: err.code, status: err.status });
      return { ok: false, httpStatus: err.status || null, errorSummary: sanitizeLogMessage(err.message), retryable: err.retryable, code: err.code, partialIds };
    }
    return { ok: false, httpStatus: null, errorSummary: "Twenty CRM sync error", retryable: true, code: "UNAVAILABLE", partialIds };
  }
}
