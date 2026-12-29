import type { FormEvent } from "react";
import { AlertTriangle, ListMusic, Loader2, Lock, Music2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { isYouTubePlaylistUrl } from "@/lib/youtube";

export interface AddTrackState {
  query: string;
  processingCount: number;
  activeTrackError: string | null;
  onQueryChange: (val: string) => void;
  onSubmitAddSong: (e: FormEvent) => void;
  onOpenPlaylistModal: (initialUrl: string) => void;
  onDismissTrackError: () => void;
}

export function AddSongBar({
  addTrack,
  isVoiceConnected,
}: {
  addTrack: AddTrackState;
  isVoiceConnected: boolean;
}) {
  if (!isVoiceConnected) {
    return (
      <div className="add-track is-locked" title="Join voice to control" aria-disabled="true">
        <Lock size={15} className="shrink-0" aria-hidden="true" />
        <span className="text-[13px]">Join a voice channel to add songs</span>
      </div>
    );
  }
  const isProcessing = addTrack.processingCount > 0;
  return (
    <>
      <form className="add-track" onSubmit={addTrack.onSubmitAddSong}>
        <Music2 size={18} />
        <Input
          aria-label="Song search or URL"
          placeholder="Paste a link or search for a song"
          value={addTrack.query}
          onChange={(event) => addTrack.onQueryChange(event.target.value)}
        />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Add playlist"
              className="h-[27px] w-[27px] text-muted-foreground hover:text-foreground shrink-0"
              onClick={() => {
                const trimmed = addTrack.query.trim();
                if (isYouTubePlaylistUrl(trimmed)) {
                  addTrack.onOpenPlaylistModal(trimmed);
                  addTrack.onQueryChange("");
                } else {
                  addTrack.onOpenPlaylistModal("");
                }
              }}
            >
              <ListMusic size={16} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Add playlist</TooltipContent>
        </Tooltip>
        <Button
          size="icon"
          aria-label="Add to queue"
          disabled={!addTrack.query.trim()}
          type="submit"
        >
          <Plus />
        </Button>
      </form>
      {isProcessing && (
        <div
          role="status"
          aria-live="polite"
          className="queue-processing-banner mb-3 flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-300"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
          <span className="truncate">
            Processing {addTrack.processingCount} queued track
            {addTrack.processingCount === 1 ? "" : "s"} in background…
          </span>
        </div>
      )}
      {addTrack.activeTrackError && (
        <div
          role="alert"
          className="mb-3 flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2.5 text-xs text-red-200"
        >
          <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-red-300">Video unavailable or playback error</div>
            <p className="mt-0.5 break-words text-red-200/90">{addTrack.activeTrackError}</p>
          </div>
          <button
            type="button"
            aria-label="Dismiss playback error"
            onClick={addTrack.onDismissTrackError}
            className="text-red-300/80 hover:text-red-100 shrink-0 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
