import "server-only";

export type HubSpotContactPayload = {
  email: string;
  name: string;
  company: string;
  phone: string;
  country: string;
  service: string;
  systems: string[];
  message: string;
  sourcePage: string;
  referenceCode: string;
  idempotencyKey: string;
};

export type HubSpotSyncResult =
  | { ok: true; contactId: string; httpStatus: number }
  | { ok: false; httpStatus: number | null; errorSummary: string; retryable: boolean };

function splitName(fullName: string): { firstname: string; lastname: string } {
  const parts = fullName.trim().split(/\s+/);
  return {
    firstname: parts[0] ?? "",
    lastname: parts.slice(1).join(" "),
  };
}

export async function getHubSpotToken(): Promise<string | null> {
  const fromEnv = process.env.HUBSPOT_PRIVATE_APP_TOKEN?.trim();
  if (fromEnv) return fromEnv;
  // Optionally read encrypted secret from SiteSetting when DB is active
  if (!process.env.DATABASE_URL) return null;
  try {
    const { prisma } = await import("@/server/db/prisma");
    const { decryptSecret } = await import("@/server/security/crypto");
    const row = await prisma.siteSetting.findUnique({ where: { key: "secret.hubspot_private_app_token" } });
    if (row?.isSecret && row.encryptedValue) {
      return decryptSecret(row.encryptedValue);
    }
  } catch {
    return null;
  }
  return null;
}

export async function syncContactToHubSpot(payload: HubSpotContactPayload, token: string): Promise<HubSpotSyncResult> {
  const baseUrl = (process.env.HUBSPOT_API_BASE_URL || "https://api.hubapi.com").replace(/\/$/, "");
  const { firstname, lastname } = splitName(payload.name);
  const properties: Record<string, string> = {
    email: payload.email,
    firstname,
    lastname,
    company: payload.company,
    phone: payload.phone,
    country: payload.country,
    hs_lead_status: "NEW",
  };

  try {
    const searchRes = await fetch(`${baseUrl}/crm/v3/objects/contacts/search`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        filterGroups: [{ filters: [{ propertyName: "email", operator: "EQ", value: payload.email }] }],
        properties: ["email"],
        limit: 1,
      }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });

    if (!searchRes.ok) {
      const retryable = searchRes.status === 429 || searchRes.status >= 500;
      return { ok: false, httpStatus: searchRes.status, errorSummary: `HubSpot search HTTP ${searchRes.status}`, retryable };
    }

    const searchData = (await searchRes.json()) as { results?: { id: string }[] };
    const existingId = searchData.results?.[0]?.id;

    if (existingId) {
      const updateRes = await fetch(`${baseUrl}/crm/v3/objects/contacts/${encodeURIComponent(existingId)}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ properties }),
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      });
      if (!updateRes.ok) {
        return {
          ok: false,
          httpStatus: updateRes.status,
          errorSummary: `HubSpot update HTTP ${updateRes.status}`,
          retryable: updateRes.status === 429 || updateRes.status >= 500,
        };
      }
      return { ok: true, contactId: existingId, httpStatus: updateRes.status };
    }

    const createRes = await fetch(`${baseUrl}/crm/v3/objects/contacts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ properties }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });

    if (!createRes.ok) {
      return {
        ok: false,
        httpStatus: createRes.status,
        errorSummary: `HubSpot create HTTP ${createRes.status}`,
        retryable: createRes.status === 429 || createRes.status >= 500,
      };
    }

    const created = (await createRes.json()) as { id?: string };
    return { ok: true, contactId: created.id ?? "created", httpStatus: createRes.status };
  } catch (err) {
    return {
      ok: false,
      httpStatus: null,
      errorSummary: err instanceof Error ? err.name : "network error",
      retryable: true,
    };
  }
}
