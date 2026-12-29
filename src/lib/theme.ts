import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

export type ThemeId = "christmas" | "inferno" | "emerald";

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  seasonal: boolean;
}

export const THEMES: readonly ThemeMeta[] = [
  { id: "inferno", label: "Inferno", seasonal: true },
  { id: "christmas", label: "Christmas", seasonal: true },
  { id: "emerald", label: "Classic", seasonal: false },
];

export const DEFAULT_THEME: ThemeId = "inferno";
const THEME_STORAGE_KEY = "musicbot_theme";

const listeners = new Set<() => void>();

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return THEMES.some((t) => t.id === value);
}

function getStoredTheme(): ThemeId {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    const raw = window.localStorage?.getItem?.(THEME_STORAGE_KEY);
    return isThemeId(raw) ? raw : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

function getThemeAssetDir(theme: ThemeId): string {
  switch (theme) {
    case "christmas":
      return "/themes/christmas";
    case "inferno":
      return "/themes/inferno";
    case "emerald":
    default:
      return "";
  }
}

export function applyThemeToDocument(theme: ThemeId) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset["theme"] = theme;
  const themeDir = getThemeAssetDir(theme);
  const svgHref = `${themeDir}/favicon.svg`;
  const icoHref = `${themeDir}/favicon.ico`;
  const svgLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  const icoLink = document.querySelector<HTMLLinkElement>('link[rel="alternate icon"]');
  if (svgLink && svgLink.getAttribute("href") !== svgHref) svgLink.setAttribute("href", svgHref);
  if (icoLink && icoLink.getAttribute("href") !== icoHref) icoLink.setAttribute("href", icoHref);
  if (themeDir) {
    const appleHref = `${themeDir}/apple-touch-icon.png`;
    const appleLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (appleLink && appleLink.getAttribute("href") !== appleHref)
      appleLink.setAttribute("href", appleHref);
  }
}

function subscribeTheme(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) onStoreChange();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onStoreChange);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

export function useDocumentHidden(): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const sync = () => setHidden(document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  return hidden;
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribeTheme, getStoredTheme, () => DEFAULT_THEME);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const setTheme = useCallback((next: ThemeId) => {
    applyThemeToDocument(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage?.setItem?.(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage write failures (private browsing / quota)
      }
    }
    for (const listener of listeners) listener();
  }, []);

  const meta = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  return {
    theme,
    setTheme,
    isChristmas: theme === "christmas",
    isInferno: theme === "inferno",
    themeMeta: meta,
    themes: THEMES,
  };
}
