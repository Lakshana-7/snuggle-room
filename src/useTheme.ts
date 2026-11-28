import { useEffect, useState } from "react";

export type Theme = "pastel" | "dark";
const KEY = "snuggle-theme";

export function getInitialTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === "dark" ? "dark" : "pastel";
  } catch {
    return "pastel";
  }
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(KEY, theme); } catch {}
  }, [theme]);

  // keep multiple toggles (start page + room) and other tabs in sync
  useEffect(() => {
    const onChange = () => setThemeState(getInitialTheme());
    window.addEventListener("snuggle-theme", onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener("snuggle-theme", onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  const setTheme = (t: Theme) => {
    try { localStorage.setItem(KEY, t); } catch {}
    setThemeState(t);
    window.dispatchEvent(new Event("snuggle-theme"));
  };

  return { theme, setTheme, toggle: () => setTheme(theme === "dark" ? "pastel" : "dark") };
}
