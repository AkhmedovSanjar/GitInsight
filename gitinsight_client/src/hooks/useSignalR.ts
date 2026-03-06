import { useEffect, useRef } from "react";
import * as signalR from "@microsoft/signalr";
import { useAuthStore } from "@/store/useAuthStore";
import { useAppConfigStore } from "@/store/useAppConfigStore";
import { useNotificationStore, formatEvent } from "@/store/useNotificationStore";
import { toast } from "@/components/ui/sonner";
import { useQueryClient } from "@tanstack/react-query";

export function useSignalR() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const apiBaseUrl = useAppConfigStore((s) => s.apiBaseUrl);
  const addNotification = useNotificationStore((s) => s.addNotification);
  const connectionRef = useRef<signalR.HubConnection | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!accessToken) return;

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${apiBaseUrl}/hubs/notifications`, {
        accessTokenFactory: () => accessToken,
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(signalR.LogLevel.Warning)
      .build();

    connection.on("Notification", (data: { eventType: string; payload: Record<string, unknown>; timestamp: string }) => {
      const message = formatEvent(data.eventType, data.payload);

      addNotification({
        eventType: data.eventType,
        message,
        timestamp: data.timestamp,
      });

      // Show toast for important events
      if (data.eventType === "sync:completed") {
        toast.success(message);
        queryClient.invalidateQueries({ queryKey: ["syncJobs"] });
        queryClient.invalidateQueries({ queryKey: ["repositories"] });
        queryClient.invalidateQueries({ queryKey: ["projects"] });
      } else if (data.eventType === "sync:failed") {
        toast.error(message);
        queryClient.invalidateQueries({ queryKey: ["syncJobs"] });
      } else if (data.eventType === "sync:started") {
        toast.info(message);
        queryClient.invalidateQueries({ queryKey: ["syncJobs"] });
      }
    });

    connection.start().catch((err) => {
      console.warn("SignalR connection failed:", err);
    });

    connectionRef.current = connection;

    return () => {
      connection.stop();
      connectionRef.current = null;
    };
  }, [accessToken, apiBaseUrl, addNotification, queryClient]);
}
