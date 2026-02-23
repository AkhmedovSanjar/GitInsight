import { create } from "zustand";

const API_BASE_URL_KEY = "gitinsight.apiBaseUrl";
const TENANT_ID_KEY = "gitinsight.tenantId";

interface AppConfigState {
  apiBaseUrl: string;
  tenantId: string;
  setApiBaseUrl: (value: string) => void;
  setTenantId: (value: string) => void;
}

function readStorage(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) || fallback;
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

export const useAppConfigStore = create<AppConfigState>((set) => ({
  apiBaseUrl: readStorage(API_BASE_URL_KEY, "http://localhost:5055"),
  tenantId: readStorage(TENANT_ID_KEY, "00000000-0000-0000-0000-000000000000"),
  setApiBaseUrl: (value) => {
    writeStorage(API_BASE_URL_KEY, value);
    set({ apiBaseUrl: value });
  },
  setTenantId: (value) => {
    writeStorage(TENANT_ID_KEY, value);
    set({ tenantId: value });
  },
}));
