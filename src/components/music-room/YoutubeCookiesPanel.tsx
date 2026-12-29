import { useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cookie,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  deleteYoutubeCookies,
  uploadYoutubeCookies,
  verifyYoutubeCookies,
  type YoutubeCookieHealthState,
  type YoutubeCookieStatus,
} from "@/lib/youtube-cookies-api";
import { getErrorMessage } from "@/types/music";

interface BadgeMeta {
  label: string;
  className: string;
}

function getBadgeMeta(state: YoutubeCookieHealthState): BadgeMeta {
  switch (state) {
    case "healthy":
      return {
        label: "Healthy",
        className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
      };
    case "expiring_soon":
      return {
        label: "Expiring soon",
        className: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      };
    case "expired":
      return {
        label: "Expired / Action needed",
        className: "bg-rose-500/15 text-rose-300 border-rose-500/30",
      };
    case "missing":
    default:
      return {
        label: "Not configured",
        className: "bg-white/10 text-muted-foreground border-white/15",
      };
  }
}

function formatUnixDate(secs: number | null): string {
  if (!secs) return "—";
  return new Date(secs * 1000).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function CookiesStatusSummary({ status }: { status: YoutubeCookieStatus }) {
  const badge = getBadgeMeta(status.state);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <Cookie size={14} className="text-primary" />
          YouTube Cookies (Admin)
        </span>
        <span
          className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${badge.className}`}
        >
          {badge.label}
        </span>
      </div>
      {status.cookie_count > 0 && (
        <div className="text-[11px] text-muted-foreground flex flex-wrap gap-x-3 gap-y-0.5">
          <span>{status.cookie_count} cookies loaded</span>
          {status.earliest_auth_expiry && (
            <span>Expires: {formatUnixDate(status.earliest_auth_expiry)}</span>
          )}
          {status.last_verified_at && (
            <span>Verified: {formatUnixDate(status.last_verified_at)}</span>
          )}
        </div>
      )}
      {status.last_error && (
        <div className="flex items-start gap-1.5 rounded-md border border-rose-500/30 bg-rose-500/10 p-2 text-[11px] text-rose-200">
          <AlertTriangle size={13} className="shrink-0 mt-0.5 text-rose-400" />
          <span className="break-words">{status.last_error}</span>
        </div>
      )}
    </div>
  );
}

function useYoutubeCookiesActions(onStatusUpdated: (next: YoutubeCookieStatus) => void) {
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState<"save" | "verify" | "clear" | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void file.text().then((text) => {
      setContent(text);
      setFeedback(null);
    });
    e.target.value = "";
  };

  const handleSave = async () => {
    if (!content.trim()) return;
    setBusy("save");
    setFeedback(null);
    try {
      const res = await uploadYoutubeCookies(content, true);
      onStatusUpdated(res.status);
      setContent("");
      setFeedback({ kind: res.verified === false ? "err" : "ok", text: res.message });
    } catch (err: unknown) {
      setFeedback({ kind: "err", text: getErrorMessage(err, "Failed to save YouTube cookies") });
    } finally {
      setBusy(null);
    }
  };

  const handleVerify = async () => {
    setBusy("verify");
    setFeedback(null);
    try {
      const res = await verifyYoutubeCookies();
      onStatusUpdated(res.status);
      setFeedback({ kind: res.verified ? "ok" : "err", text: res.message });
    } catch (err: unknown) {
      setFeedback({ kind: "err", text: getErrorMessage(err, "Verification failed") });
    } finally {
      setBusy(null);
    }
  };

  const handleClear = async () => {
    setBusy("clear");
    setFeedback(null);
    try {
      const res = await deleteYoutubeCookies();
      onStatusUpdated(res.status);
      setFeedback({ kind: "ok", text: res.message });
    } catch (err: unknown) {
      setFeedback({ kind: "err", text: getErrorMessage(err, "Failed to clear cookies") });
    } finally {
      setBusy(null);
    }
  };

  return {
    content,
    setContent,
    busy,
    feedback,
    handleFileChange,
    handleSave,
    handleVerify,
    handleClear,
  };
}

export function YoutubeCookiesPanel({
  status,
  onStatusUpdated,
}: {
  status: YoutubeCookieStatus;
  onStatusUpdated: (next: YoutubeCookieStatus) => void;
}) {
  const {
    content,
    setContent,
    busy,
    feedback,
    handleFileChange,
    handleSave,
    handleVerify,
    handleClear,
  } = useYoutubeCookiesActions(onStatusUpdated);

  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-3 space-y-2.5 text-left">
      <CookiesStatusSummary status={status} />
      <p className="text-[11px] text-muted-foreground leading-relaxed">
        Paste or load Netscape <code className="text-foreground">cookies.txt</code> or Cookie-Editor{" "}
        <code className="text-foreground">.json</code> from a private YouTube login (then close the
        window) to prevent HTTP 429 / bot checks. Applies immediately with no restart.
      </p>
      <textarea
        aria-label="YouTube cookies content"
        rows={3}
        placeholder='# Netscape HTTP Cookie File... or [{ "domain": ".youtube.com", ... }]'
        value={content}
        onChange={(e) => setContent(e.target.value)}
        disabled={busy !== null}
        className="w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 font-mono text-[11px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          onClick={() => {
            void handleSave();
          }}
          disabled={busy !== null || !content.trim()}
          className="h-7 text-xs"
        >
          {busy === "save" ? (
            <>
              <Loader2 size={12} className="animate-spin mr-1" />
              Verifying...
            </>
          ) : (
            <>
              <CheckCircle2 size={12} className="mr-1" />
              Save &amp; Verify
            </>
          )}
        </Button>
        <label className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium cursor-pointer transition-colors">
          <Upload size={12} />
          <span>Load .txt / .json</span>
          <input
            type="file"
            accept=".txt,.json"
            className="hidden"
            onChange={handleFileChange}
            disabled={busy !== null}
          />
        </label>
        {status.cookie_count > 0 && (
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void handleVerify();
              }}
              disabled={busy !== null}
              className="h-7 text-xs"
            >
              <RefreshCw size={12} className={`mr-1 ${busy === "verify" ? "animate-spin" : ""}`} />
              Test Live
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                void handleClear();
              }}
              disabled={busy !== null}
              className="h-7 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
            >
              <Trash2 size={12} className="mr-1" />
              Clear
            </Button>
          </>
        )}
      </div>
      {feedback && (
        <p
          className={`text-[11px] font-medium ${feedback.kind === "ok" ? "text-emerald-400" : "text-rose-400"}`}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
}
