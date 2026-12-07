"use client";

import { useEffect } from "react";
import { applyTheme, getStoredTheme } from "@/lib/theme";
import { fetchUserSettings } from "@/lib/user-settings";

/**
 * Marks the document as the signed-in app (`pc-app`, which scopes the app
 * theme overrides in globals.css) and applies the user's saved light/dark
 * preference while it is mounted, and puts the document back to the default dark theme when it
 * unmounts (so the marketing and auth pages, which are always dark, are not
 * affected if someone navigates there client-side).
 */
export default function ThemeSync() {
  useEffect(() => {
    document.documentElement.classList.add("pc-app");
    applyTheme(getStoredTheme());

    // The saved account preference wins over this browser's, so it follows the user across devices.
    let cancelled = false;
    fetchUserSettings().then((settings) => {
      if (cancelled || !settings?.theme) return;
      try {
        localStorage.setItem("theme", settings.theme);
      } catch {}
      applyTheme(settings.theme);
    });
    return () => {
      cancelled = true;
      document.documentElement.classList.remove("pc-app");
      applyTheme("dark");
    };
  }, []);

  return null;
}
