import { ListMusic } from "lucide-react";
import type { PlaylistPreviewResponse } from "@/lib/api";
import { optimizeSmallThumbnailUrl } from "@/lib/youtube";

interface PlaylistPreviewHeaderProps {
  preview: PlaylistPreviewResponse;
  totalTracks: number;
}

export function PlaylistPreviewHeader({ preview, totalTracks }: PlaylistPreviewHeaderProps) {
  const countLabel = preview.has_more
    ? `${totalTracks}${preview.total_tracks > totalTracks ? ` of ${preview.total_tracks}` : "+"} songs`
    : `${preview.total_tracks} songs`;

  return (
    <div className="flex items-center gap-3 p-3 rounded-lg bg-card/60 border border-border">
      {preview.thumbnail ? (
        <img
          src={optimizeSmallThumbnailUrl(preview.thumbnail)}
          alt=""
          className="w-14 h-14 rounded-md object-cover shrink-0 bg-muted"
          onError={(e) => {
            const target = e.currentTarget;
            if (target.src.includes("/maxresdefault.jpg")) {
              target.src = target.src.replace("/maxresdefault.jpg", "/mqdefault.jpg");
            }
          }}
        />
      ) : (
        <div className="w-14 h-14 rounded-md bg-muted flex items-center justify-center shrink-0 text-muted-foreground">
          <ListMusic size={24} />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <h4 className="text-sm font-semibold text-foreground truncate" title={preview.title}>
          {preview.title}
        </h4>
        <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
          {preview.uploader && <span className="truncate">{preview.uploader}</span>}
          {preview.uploader && <span>•</span>}
          <span className="font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full text-[11px]">
            {countLabel}
          </span>
        </div>
      </div>
    </div>
  );
}
