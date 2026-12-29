import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { fetchActiveTheme, getThemeStreamUrl, updateGlobalTheme } from "@/lib/api-theme";
import { useVisibilityEventSource } from "@/hooks/useVisibilityEventSource";

export type ThemeId = "newyear" | "christmas" | "inferno" | "emerald";

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  seasonal: boolean;
}

export const THEMES: readonly ThemeMeta[] = [
  { id: "inferno", label: "Inferno", seasonal: true },
  { id: "newyear", label: "New Year", seasonal: true },
  { id: "christmas", label: "Christmas", seasonal: true },
  { id: "emerald", label: "Classic", seasonal: false },
];

export const DEFAULT_THEME: ThemeId = "inferno";
const THEME_STORAGE_KEY = "musicbot_theme";

const THEME_ASSET_DIRS: Record<ThemeId, string> = {
  newyear: "/themes/newyear",
  christmas: "/themes/christmas",
  inferno: "/themes/inferno",
  emerald: "",
};

const listeners = new Set<() => void>();
let currentTheme: ThemeId | null = null;

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return THEMES.some((item) => item.id === value);
}

function readCachedTheme(): ThemeId {
  if (typeof window === "undefined") {
    return DEFAULT_THEME;
  }
  try {
    const raw = window.localStorage?.getItem?.(THEME_STORAGE_KEY);
    return isThemeId(raw) ? raw : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

function getActiveThemeSnapshot(): ThemeId {
  if (currentTheme !== null) {
    return currentTheme;
  }
  return readCachedTheme();
}

export function applyThemeToDocument(theme: ThemeId) {
  if (typeof document === "undefined") {
    return;
  }
  document.documentElement.dataset["theme"] = theme;
  const themeDir = THEME_ASSET_DIRS[theme];
  const svgHref = `${themeDir}/favicon.svg`;
  const icoHref = `${themeDir}/favicon.ico`;
  const svgLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  const icoLink = document.querySelector<HTMLLinkElement>('link[rel="alternate icon"]');
  if (svgLink && svgLink.getAttribute("href") !== svgHref) {
    svgLink.setAttribute("href", svgHref);
  }
  if (icoLink && icoLink.getAttribute("href") !== icoHref) {
    icoLink.setAttribute("href", icoHref);
  }
  if (themeDir) {
    const appleHref = `${themeDir}/apple-touch-icon.png`;
    const appleLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (appleLink && appleLink.getAttribute("href") !== appleHref) {
      appleLink.setAttribute("href", appleHref);
    }
  }
}

function writeThemeStore(next: ThemeId) {
  currentTheme = next;
  applyThemeToDocument(next);
  if (typeof window !== "undefined") {
    try {
      window.localStorage?.setItem?.(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage write failures (private browsing / quota)
    }
  }
  for (const listener of listeners) {
    listener();
  }
}

export function applyServerTheme(raw: string | null | undefined) {
  if (!isThemeId(raw)) {
    return;
  }
  if (currentTheme === raw) {
    return;
  }
  writeThemeStore(raw);
}

function subscribeTheme(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY && isThemeId(event.newValue)) {
      currentTheme = event.newValue;
      onStoreChange();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(onStoreChange);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

export function useDocumentHidden(): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (typeof document === "undefined") {
      return undefined;
    }
    const sync = () => setHidden(document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  return hidden;
}

function parseThemeStreamPayload(raw: string): ThemeId | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }
    const candidate = Reflect.get(parsed, "theme");
    return typeof candidate === "string" && isThemeId(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

function handleThemeStreamMessage(raw: string): void {
  const next = parseThemeStreamPayload(raw);
  if (next) {
    applyServerTheme(next);
  }
}

export interface UseThemeOptions {
  canManageTheme?: boolean;
  enablePublicStream?: boolean;
  onError?: (message: string) => void;
}

export function useTheme(options: UseThemeOptions = {}) {
  const { canManageTheme = false, enablePublicStream = false, onError } = options;
  const theme = useSyncExternalStore(subscribeTheme, getActiveThemeSnapshot, () => DEFAULT_THEME);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }
    let active = true;
    void fetchActiveTheme()
      .then((serverTheme) => {
        if (active && serverTheme) {
          applyServerTheme(serverTheme);
        }
      })
      .catch(() => {
        // Keep cached/default theme if backend is temporarily unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  // Wait until auth resolves before opening /api/theme/stream so signed-in users never
  // open and immediately drop an extra SSE connection before /api/stream/{guild_id} connects.
  useVisibilityEventSource({
    enabled: enablePublicStream,
    getUrl: getThemeStreamUrl,
    onMessage: handleThemeStreamMessage,
  });

  const setTheme = useCallback(
    (next: ThemeId) => {
      if (!canManageTheme) {
        return;
      }
      const previous = getActiveThemeSnapshot();
      if (previous === next) {
        return;
      }
      writeThemeStore(next);
      void updateGlobalTheme(next)
        .then((confirmed) => {
          if (isThemeId(confirmed)) {
            applyServerTheme(confirmed);
          }
        })
        .catch((err: unknown) => {
          writeThemeStore(previous);
          const message =
            err instanceof Error && err.message
              ? err.message
              : "Could not update the global theme. Please try again.";
          onError?.(message);
        });
    },
    [canManageTheme, onError],
  );

  const meta = THEMES.find((item) => item.id === theme) ?? THEMES[0];

  return {
    theme,
    setTheme,
    canManageTheme,
    isChristmas: theme === "christmas",
    isInferno: theme === "inferno",
    isNewYear: theme === "newyear",
    themeMeta: meta,
    themes: THEMES,
  };
}
