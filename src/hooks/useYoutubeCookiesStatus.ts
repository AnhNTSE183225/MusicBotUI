import { useCallback, useEffect, useState } from "react";
import type { DiscordUser } from "@/lib/api";
import { getYoutubeCookiesStatus, type YoutubeCookieStatus } from "@/lib/youtube-cookies-api";

export interface YoutubeCookiesController {
  isAdmin: boolean;
  status: YoutubeCookieStatus | null;
  refresh: () => Promise<void>;
  applyStatus: (next: YoutubeCookieStatus) => void;
}

export function useYoutubeCookiesStatus(user: DiscordUser | null): YoutubeCookiesController {
  const [isAdmin, setIsAdmin] = useState(false);
  const [status, setStatus] = useState<YoutubeCookieStatus | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await getYoutubeCookiesStatus();
      setIsAdmin(res.is_admin);
      setStatus(res.status);
    } catch {
      // Silently ignore when unauthenticated or endpoint unavailable in tests
    }
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    const load = async () => {
      try {
        const res = await getYoutubeCookiesStatus();
        if (cancelled) return;
        setIsAdmin(res.is_admin);
        setStatus(res.status);
      } catch {
        // Non-fatal background check
      }
    };
    void load();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void load();
    }, 60_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [user]);

  const applyStatus = useCallback((next: YoutubeCookieStatus) => {
    setStatus(next);
  }, []);

  return { isAdmin, status, refresh, applyStatus };
}
