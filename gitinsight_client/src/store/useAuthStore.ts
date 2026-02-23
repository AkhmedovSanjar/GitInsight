import { create } from "zustand";

const AUTH_STORAGE_KEY = "gitinsight.auth";

type AuthState = {
  accessToken: string | null;
  userId: string | null;
  tenantId: string | null;
  username: string | null;
  role: string | null;
  isPlatformAdmin: boolean;
  setAuth: (payload: {
    accessToken: string;
    userId: string;
    tenantId: string;
    username: string;
    role: string;
    isPlatformAdmin: boolean;
  }) => void;
  clearAuth: () => void;
};

function loadAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveAuth(value: Omit<AuthState, "setAuth" | "clearAuth">) {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // ignore storage failures
  }
}

const initial = loadAuth();

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: initial?.accessToken ?? null,
  userId: initial?.userId ?? null,
  tenantId: initial?.tenantId ?? null,
  username: initial?.username ?? null,
  role: initial?.role ?? null,
  isPlatformAdmin: initial?.isPlatformAdmin ?? false,
  setAuth: (payload) =>
    set(() => {
      const next = {
        accessToken: payload.accessToken,
        userId: payload.userId,
        tenantId: payload.tenantId,
        username: payload.username,
        role: payload.role,
        isPlatformAdmin: payload.isPlatformAdmin,
      };
      saveAuth(next);
      return next;
    }),
  clearAuth: () =>
    set(() => {
      const cleared = {
        accessToken: null,
        userId: null,
        tenantId: null,
        username: null,
        role: null,
        isPlatformAdmin: false,
      };
      saveAuth(cleared);
      return cleared;
    }),
}));
