import { useAppConfigStore } from "@/store/useAppConfigStore";
import { useAuthStore } from "@/store/useAuthStore";
import type { ZodType } from "zod";

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";
const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";

type QueryValue = string | number | boolean | undefined | null;

interface RequestOptions<T = unknown> {
  method?: HttpMethod;
  body?: unknown;
  query?: Record<string, QueryValue | QueryValue[]>;
  responseType?: "json" | "blob" | "text";
  /**
   * Optional Zod schema to validate the response against. When provided,
   * the parsed JSON is run through schema.parse(...) before being returned.
   * Lets call sites opt into strict runtime validation without forcing it
   * across all 60+ existing endpoints in one go.
   */
  schema?: ZodType<T>;
}

function buildUrl(baseUrl: string, path: string, query?: RequestOptions["query"]) {
  const url = new URL(path.startsWith("http") ? path : `${baseUrl}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined && item !== null) {
            url.searchParams.append(key, String(item));
          }
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

export async function apiRequest<T>(path: string, options: RequestOptions<T> = {}): Promise<T> {
  const { apiBaseUrl, tenantId } = useAppConfigStore.getState();
  const auth = useAuthStore.getState();
  const settingsTenant = tenantId && tenantId !== EMPTY_GUID ? tenantId : null;
  const authTenant = auth.tenantId && auth.tenantId !== EMPTY_GUID ? auth.tenantId : null;

  const resolvedTenantId = auth.isPlatformAdmin
    ? settingsTenant || authTenant || EMPTY_GUID
    : authTenant || settingsTenant || EMPTY_GUID;

  const response = await fetch(buildUrl(apiBaseUrl, path, options.query), {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      "X-Tenant-Id": resolvedTenantId,
      ...(auth.accessToken ? { Authorization: `Bearer ${auth.accessToken}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    if (response.status === 401 && auth.accessToken) {
      useAuthStore.getState().clearAuth();
      if (window.location.pathname !== "/login") {
        window.location.replace("/login");
      }
      throw new Error("Unauthorized. Please sign in again.");
    }

    const text = await response.text();
    throw new Error(text || `Request failed with status ${response.status}`);
  }

  if (options.responseType === "blob") {
    return (await response.blob()) as T;
  }

  if (options.responseType === "text") {
    return (await response.text()) as T;
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const json = await response.json();
  if (options.schema) {
    // schema.parse throws ZodError on shape mismatch — call sites that
    // opt in get a clear runtime failure instead of a downstream NRE.
    return options.schema.parse(json);
  }
  return json as T;
}
