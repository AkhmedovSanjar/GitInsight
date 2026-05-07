import { useAppConfigStore } from "@/store/useAppConfigStore";
import { useAuthStore } from "@/store/useAuthStore";

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";
const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";

type QueryValue = string | number | boolean | undefined | null;

interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  query?: Record<string, QueryValue | QueryValue[]>;
  responseType?: "json" | "blob" | "text";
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

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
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

  return (await response.json()) as T;
}
