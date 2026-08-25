import { createContext, createElement, useContext, useEffect, useState } from "react";

const THEME_STORAGE_KEY = "codesuu_theme";
const DEFAULT_THEME = "luxury";

export const APP_THEMES = [
  {
    name: "luxury",
    label: "Luxury",
    description: "Black-and-gold contrast with a premium feel.",
    logoTone: "light",
    swatches: ["#13161f", "#c58b12", "#f5d072"],
  },
  {
    name: "night",
    label: "Night",
    description: "Deep navy surfaces built for long sessions.",
    logoTone: "light",
    swatches: ["#0f172a", "#2563eb", "#38bdf8"],
  },
  {
    name: "dracula",
    label: "Dracula",
    description: "Moody violet tones with vivid accents.",
    logoTone: "light",
    swatches: ["#282a36", "#bd93f9", "#ff79c6"],
  },
  {
    name: "corporate",
    label: "Corporate",
    description: "Clean light surfaces with crisp blue energy.",
    logoTone: "dark",
    swatches: ["#f8fafc", "#2563eb", "#0ea5e9"],
  },
  {
    name: "emerald",
    label: "Emerald",
    description: "Soft light panels with fresh green accents.",
    logoTone: "dark",
    swatches: ["#f8fafc", "#10b981", "#14b8a6"],
  },
  {
    name: "winter",
    label: "Winter",
    description: "An airy cool palette with icy blue depth.",
    logoTone: "dark",
    swatches: ["#eef6ff", "#3b82f6", "#67e8f9"],
  },
];

const themeMap = Object.fromEntries(APP_THEMES.map((theme) => [theme.name, theme]));
const ThemeContext = createContext(null);

function normalizeTheme(themeName) {
  return themeMap[themeName] ? themeName : DEFAULT_THEME;
}

export function getStoredTheme() {
  if (typeof window === "undefined") return DEFAULT_THEME;

  try {
    return normalizeTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

export function syncThemeWithDocument(themeName) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", normalizeTheme(themeName));
}

export function ThemeProvider({ children, initialTheme = DEFAULT_THEME }) {
  const [theme, setThemeState] = useState(() => normalizeTheme(initialTheme || getStoredTheme()));

  useEffect(() => {
    syncThemeWithDocument(theme);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch {
        // Ignore storage failures and keep the theme in memory.
      }
    }
  }, [theme]);

  const setTheme = (nextTheme) => {
    setThemeState(normalizeTheme(nextTheme));
  };

  return createElement(
    ThemeContext.Provider,
    {
      value: {
        theme,
        setTheme,
        themes: APP_THEMES,
        activeTheme: themeMap[theme] || themeMap[DEFAULT_THEME],
      },
    },
    children
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider");
  return context;
}