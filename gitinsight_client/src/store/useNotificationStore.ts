import { create } from "zustand";

export interface AppNotification {
  id: string;
  eventType: string;
  message: string;
  timestamp: string;
  read: boolean;
}

interface NotificationState {
  notifications: AppNotification[];
  unreadCount: number;
  addNotification: (n: Omit<AppNotification, "id" | "read">) => void;
  markAllRead: () => void;
  clearAll: () => void;
}

let counter = 0;

function formatEvent(eventType: string, payload: Record<string, unknown>): string {
  switch (eventType) {
    case "sync:started": return `Sync job ${String(payload.jobId ?? "").slice(0, 8)} started`;
    case "sync:completed": return `Sync job ${String(payload.jobId ?? "").slice(0, 8)} completed`;
    case "sync:failed": return `Sync job ${String(payload.jobId ?? "").slice(0, 8)} failed: ${payload.error ?? "unknown error"}`;
    case "webhook:received": return `Webhook received: ${payload.event ?? "event"}`;
    default: return `${eventType}`;
  }
}

export { formatEvent };

export const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [],
  unreadCount: 0,
  addNotification: (n) =>
    set((state) => {
      const notification: AppNotification = { ...n, id: `notif-${++counter}`, read: false };
      const notifications = [notification, ...state.notifications].slice(0, 50);
      return { notifications, unreadCount: state.unreadCount + 1 };
    }),
  markAllRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
      unreadCount: 0,
    })),
  clearAll: () => set({ notifications: [], unreadCount: 0 }),
}));
