import { create } from "zustand";

const API_BASE_URL_KEY = "gitinsight.apiBaseUrl";
const TENANT_ID_KEY = "gitinsight.tenantId";
const DEFAULT_REPOSITORY_IDS_KEY = "gitinsight.defaultRepositoryIds.v1";
const DEFAULT_PROJECT_IDS_KEY = "gitinsight.defaultProjectIds.v1";

interface AppConfigState {
  apiBaseUrl: string;
  tenantId: string;
  defaultRepositoryIds: string[];
  defaultProjectIds: string[];
  setApiBaseUrl: (value: string) => void;
  setTenantId: (value: string) => void;
  setDefaultRepositoryIds: (value: string[]) => void;
  setDefaultProjectIds: (value: string[]) => void;
}

function readStorage(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function readStorageArray(key: string, fallback: string[]) {
  try {
    if (typeof localStorage === "undefined") {
      return fallback;
    }

    const raw = localStorage.getItem(key);
    if (!raw) {
      return fallback;
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return fallback;
    }

    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore storage failures
  }
}

function writeStorageArray(key: string, values: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(values));
  } catch {
    // ignore storage failures
  }
}

export const useAppConfigStore = create<AppConfigState>((set) => ({
  apiBaseUrl: readStorage(API_BASE_URL_KEY, "http://localhost:5055"),
  tenantId: readStorage(TENANT_ID_KEY, "00000000-0000-0000-0000-000000000000"),
  defaultRepositoryIds: readStorageArray(DEFAULT_REPOSITORY_IDS_KEY, []),
  defaultProjectIds: readStorageArray(DEFAULT_PROJECT_IDS_KEY, []),
  setApiBaseUrl: (value) => {
    writeStorage(API_BASE_URL_KEY, value);
    set({ apiBaseUrl: value });
  },
  setTenantId: (value) => {
    writeStorage(TENANT_ID_KEY, value);
    set({ tenantId: value });
  },
  setDefaultRepositoryIds: (value) => {
    const next = [...new Set((value || []).filter((id) => Boolean(id)))] as string[];
    writeStorageArray(DEFAULT_REPOSITORY_IDS_KEY, next);
    set({ defaultRepositoryIds: next });
  },
  setDefaultProjectIds: (value) => {
    const next = [...new Set((value || []).filter((id) => Boolean(id)))] as string[];
    writeStorageArray(DEFAULT_PROJECT_IDS_KEY, next);
    set({ defaultProjectIds: next });
  },
}));
