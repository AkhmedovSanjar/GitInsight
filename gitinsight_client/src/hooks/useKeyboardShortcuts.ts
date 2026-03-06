import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

export interface Shortcut {
  keys: string;
  label: string;
  category: string;
}

export const shortcuts: Shortcut[] = [
  { keys: "g d", label: "Go to Dashboards", category: "Navigation" },
  { keys: "g r", label: "Go to Repositories", category: "Navigation" },
  { keys: "g i", label: "Go to Issues", category: "Navigation" },
  { keys: "g p", label: "Go to Projects", category: "Navigation" },
  { keys: "g s", label: "Go to Sync", category: "Navigation" },
  { keys: "g o", label: "Go to Overview", category: "Navigation" },
  { keys: "g e", label: "Go to Settings", category: "Navigation" },
  { keys: "?", label: "Show keyboard shortcuts", category: "General" },
  { keys: "Ctrl+K", label: "Open search palette", category: "General" },
];

const NAV_MAP: Record<string, string> = {
  "g d": "/dashboards",
  "g r": "/repositories",
  "g i": "/issues",
  "g p": "/projects",
  "g s": "/sync",
  "g o": "/",
  "g e": "/settings",
};

export function useKeyboardShortcuts(onShowHelp: () => void) {
  const navigate = useNavigate();

  useEffect(() => {
    let pendingPrefix = "";
    let timer: ReturnType<typeof setTimeout> | null = null;

    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable;

      if (isInput) return;

      if (e.key === "?" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        onShowHelp();
        return;
      }

      if (pendingPrefix === "g") {
        if (timer) clearTimeout(timer);
        const combo = `g ${e.key}`;
        const path = NAV_MAP[combo];
        if (path) {
          e.preventDefault();
          navigate(path);
        }
        pendingPrefix = "";
        return;
      }

      if (e.key === "g" && !e.ctrlKey && !e.metaKey) {
        pendingPrefix = "g";
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => { pendingPrefix = ""; }, 800);
        return;
      }
    };

    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("keydown", handler);
      if (timer) clearTimeout(timer);
    };
  }, [navigate, onShowHelp]);
}
