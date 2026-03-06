import { create } from "zustand";

type Theme = "light" | "dark" | "system";

const THEME_KEY = "gitinsight.theme";

function getStoredTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") return stored;
  } catch {}
  return "dark";
}

function getSystemDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyTheme(theme: Theme) {
  const isDark = theme === "dark" || (theme === "system" && getSystemDark());
  document.documentElement.classList.toggle("dark", isDark);
}

interface ThemeState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

export const useThemeStore = create<ThemeState>((set) => {
  const initial = getStoredTheme();
  applyTheme(initial);

  // Listen for system theme changes
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    const current = getStoredTheme();
    if (current === "system") applyTheme("system");
  });

  return {
    theme: initial,
    setTheme: (theme) => {
      try { localStorage.setItem(THEME_KEY, theme); } catch {}
      applyTheme(theme);
      set({ theme });
    },
  };
});
