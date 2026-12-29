import { Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isYouTubePlaylistUrl } from "@/lib/youtube";

interface PlaylistUrlBarProps {
  url: string;
  loading: boolean;
  isBusy: boolean;
  onChange: (val: string) => void;
  onClear: () => void;
  onFetch: (targetUrl: string) => void;
}

export function PlaylistUrlBar({
  url,
  loading,
  isBusy,
  onChange,
  onClear,
  onFetch,
}: PlaylistUrlBarProps) {
  return (
    <div className="flex items-center gap-2">
      <div className="relative flex-1">
        <Input
          aria-label="Playlist URL input"
          placeholder="Paste YouTube playlist URL (e.g. https://www.youtube.com/playlist?list=...)"
          value={url}
          onChange={(e) => onChange(e.target.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData?.getData("text")?.trim();
            if (pasted && isYouTubePlaylistUrl(pasted)) {
              e.preventDefault();
              onChange(pasted);
              onFetch(pasted);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onFetch(url.trim());
            }
          }}
          className="text-xs pr-8 h-9"
          disabled={isBusy}
        />
        {url && (
          <button
            type="button"
            aria-label="Clear URL"
            onClick={onClear}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs"
          >
            <X size={14} />
          </button>
        )}
      </div>
      <Button
        type="button"
        size="sm"
        onClick={() => onFetch(url.trim())}
        disabled={!url.trim() || isBusy}
        className="h-9 px-4 text-xs font-medium"
      >
        {loading ? <Loader2 size={14} className="animate-spin mr-1.5" /> : null}
        Preview
      </Button>
    </div>
  );
}

interface PlaylistModalFooterProps {
  isVoiceConnected: boolean;
  hasPreview: boolean;
  selectedCount: number;
  adding: boolean;
  loadingMore: boolean;
  isBusy: boolean;
  onCancel: () => void;
  onAdd: () => void;
}

export function PlaylistModalFooter({
  isVoiceConnected,
  hasPreview,
  selectedCount,
  adding,
  loadingMore,
  isBusy,
  onCancel,
  onAdd,
}: PlaylistModalFooterProps) {
  let footerText = "Paste a playlist URL to start";
  if (!isVoiceConnected) {
    footerText = "Join a voice channel first to queue tracks.";
  } else if (hasPreview) {
    footerText = `Will add ${selectedCount} song(s) to queue`;
  }

  return (
    <div className="flex items-center justify-between pt-2 border-t border-border mt-auto">
      <span
        className={`text-xs ${isVoiceConnected ? "text-muted-foreground" : "text-amber-500 font-medium"}`}
      >
        {footerText}
      </span>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCancel}
          disabled={adding || loadingMore}
          className="text-xs h-8"
        >
          Cancel
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={onAdd}
          disabled={!hasPreview || selectedCount === 0 || !isVoiceConnected || isBusy}
          className="text-xs h-8 font-medium gap-1.5"
        >
          {adding ? (
            <>
              <Loader2 size={13} className="animate-spin" />
              Adding...
            </>
          ) : (
            <>
              <Plus size={14} />
              Add {selectedCount > 0 ? `${selectedCount} songs` : "to Queue"}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
