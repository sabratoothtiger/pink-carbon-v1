"use client";

import { useCallback, useSyncExternalStore } from "react";
import { saveUserSettings } from "@/lib/user-settings";

export type Theme = "dark" | "light";

const STORAGE_KEY = "theme";
const CHANGE_EVENT = "pc-theme-change";

// PrimeReact component colors are hard-coded per theme file (not CSS
// variables), so light/dark is done by swapping the <link id="prime-theme">
// stylesheet. The inline script in app/layout.tsx does the same swap before
// first paint to avoid a flash.
const PRIME_THEME_HREF: Record<Theme, string> = {
  dark: "/themes/lara-dark-pink/theme.css",
  light: "/themes/lara-light-pink/theme.css",
};

export function getStoredTheme(): Theme {
  try {
    return localStorage.getItem(STORAGE_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

/** Applies a theme to the document without persisting it. */
export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle("light", theme === "light");
  root.style.colorScheme = theme;

  const link = document.getElementById("prime-theme") as HTMLLinkElement | null;
  const href = PRIME_THEME_HREF[theme];
  if (link && !link.href.endsWith(href)) link.href = href;

  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(callback: () => void) {
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

// What is actually applied right now (reflects the <html> class, so it stays
// correct even before/after ThemeSync mounts).
function getSnapshot(): Theme {
  return document.documentElement.classList.contains("light") ? "light" : "dark";
}

export function useTheme(): { theme: Theme; setTheme: (theme: Theme) => void; toggleTheme: () => void } {
  const theme = useSyncExternalStore(subscribe, getSnapshot, () => "dark" as Theme);

  const setTheme = useCallback((next: Theme) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // storage unavailable: still apply for this page view
    }
    applyTheme(next);
    // Remember it on the account too (signed-in app only), so it follows them across devices.
    if (document.documentElement.classList.contains("pc-app")) void saveUserSettings({ theme: next });
  }, []);

  const toggleTheme = useCallback(() => setTheme(getSnapshot() === "light" ? "dark" : "light"), [setTheme]);

  return { theme, setTheme, toggleTheme };
}
