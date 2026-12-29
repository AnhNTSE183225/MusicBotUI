import { Check, ListMusic, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PlaylistTrack } from "@/lib/api";
import { optimizeSmallThumbnailUrl } from "@/lib/youtube";

function formatDuration(seconds: number): string {
  if (!seconds || isNaN(seconds)) return "0:00";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

interface PlaylistTrackListProps {
  tracks: PlaylistTrack[];
  clampedStart: number;
  clampedEnd: number;
  hasMore: boolean;
  loadingMore: boolean;
  adding: boolean;
  onLoadMore: () => void;
}

export function PlaylistTrackList({
  tracks,
  clampedStart,
  clampedEnd,
  hasMore,
  loadingMore,
  adding,
  onLoadMore,
}: PlaylistTrackListProps) {
  return (
    <div className="flex-1 min-h-[140px] max-h-[260px] overflow-y-auto rounded-lg border border-border/80 bg-background/50 divide-y divide-border/40 pr-1">
      {tracks.map((track) => {
        const isIncluded = track.index >= clampedStart && track.index <= clampedEnd;
        return (
          <div
            key={track.id || track.index}
            className={`flex items-center gap-2.5 px-3 py-2 text-xs transition-colors ${
              isIncluded ? "bg-primary/5 text-foreground" : "opacity-40 text-muted-foreground"
            }`}
          >
            <span className="w-7 text-center font-mono text-[11px] shrink-0 font-medium">
              {isIncluded ? <Check size={12} className="inline text-primary mr-0.5" /> : null}
              {track.index}
            </span>
            {track.thumbnail ? (
              <img
                src={optimizeSmallThumbnailUrl(track.thumbnail)}
                alt=""
                loading="lazy"
                className="w-8 h-8 rounded object-cover shrink-0 bg-muted"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (target.src.includes("/maxresdefault.jpg")) {
                    target.src = target.src.replace("/maxresdefault.jpg", "/mqdefault.jpg");
                  }
                }}
              />
            ) : (
              <div className="w-8 h-8 rounded bg-muted shrink-0 flex items-center justify-center text-muted-foreground">
                <ListMusic size={14} />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate" title={track.title}>
                {track.title}
              </div>
              {track.artist && (
                <div className="text-[11px] text-muted-foreground truncate">{track.artist}</div>
              )}
            </div>
            <span className="font-mono text-[11px] text-muted-foreground shrink-0">
              {formatDuration(track.duration)}
            </span>
          </div>
        );
      })}
      {hasMore && (
        <div className="p-2.5 flex justify-center bg-card/30">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onLoadMore}
            disabled={loadingMore || adding}
            className="h-8 px-4 text-xs font-medium gap-1.5"
          >
            {loadingMore ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                Loading more...
              </>
            ) : (
              "Load more (next 20)"
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
