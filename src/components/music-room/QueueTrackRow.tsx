import { memo } from "react";
import { AlertTriangle, Clock3, Loader2, Pause, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarqueeText } from "@/components/MarqueeText";
import { IconControl, RequesterAvatar } from "@/components/music-room/IconControl";
import { optimizeSmallThumbnailUrl } from "@/lib/youtube";
import type { DiscordUser, PlaybackStatus, QueueSongStatus } from "@/lib/api";
import { formatTime, type Track } from "@/types/music";

interface QueueTrackRowProps {
  track: Track;
  isCurrent: boolean;
  status?: PlaybackStatus | undefined;
  playing: boolean;
  stopped: boolean;
  user: DiscordUser | null;
  readOnly?: boolean;
  onTogglePlay: () => void;
  onSkipTo: (index: number, queueId?: string) => void;
  onRemove: (index: number, queueId?: string) => void;
}

function QueueRowArtwork({
  track,
  trackStatus,
  isCurrent,
  playing,
  readOnly,
  onPlayClick,
}: {
  track: Track;
  trackStatus: QueueSongStatus;
  isCurrent: boolean;
  playing: boolean;
  readOnly: boolean;
  onPlayClick: () => void;
}) {
  if (trackStatus === "pending" || trackStatus === "loading") {
    return (
      <div className="queue-art flex items-center justify-center rounded-[4px] border border-white/10 bg-white/5 text-muted-foreground">
        {trackStatus === "loading" ? (
          <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
        ) : (
          <Clock3 className="h-4 w-4 text-amber-300/80" aria-hidden="true" />
        )}
      </div>
    );
  }

  let playLabel = `Play ${track.title} next`;
  if (isCurrent) {
    playLabel = playing ? "Pause" : "Resume";
  }
  return (
    <div className="queue-art">
      <img
        src={optimizeSmallThumbnailUrl(track.image)}
        alt=""
        loading="lazy"
        width={42}
        height={42}
        onError={(e) => {
          const target = e.currentTarget;
          if (target.src.includes("/maxresdefault.jpg")) {
            target.src = target.src.replace("/maxresdefault.jpg", "/mqdefault.jpg");
          }
        }}
      />
      {!readOnly && trackStatus !== "error" && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={playLabel}
          className="queue-play"
          onClick={onPlayClick}
        >
          {isCurrent && playing ? (
            <Pause className="fill-current" />
          ) : (
            <Play className="fill-current" />
          )}
        </Button>
      )}
    </div>
  );
}

function QueueRowBadge({
  trackStatus,
  isCurrent,
  status,
  playing,
  hasError,
}: {
  trackStatus: QueueSongStatus;
  isCurrent: boolean;
  status?: PlaybackStatus | undefined;
  playing: boolean;
  hasError: boolean;
}) {
  if (isCurrent) {
    let label = "PAUSED";
    if (status === "loading") {
      label = "LOADING...";
    } else if (playing) {
      label = "NOW PLAYING";
    }
    return <span className="now-playing-badge">{label}</span>;
  }
  if (trackStatus === "pending") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-200 shrink-0">
        Queued
      </span>
    );
  }
  if (trackStatus === "loading") {
    return (
      <span className="resolving-pill-badge inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-300 shrink-0 animate-pulse">
        Resolving...
      </span>
    );
  }
  if (hasError || trackStatus === "error") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-red-500/40 bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-red-300 shrink-0">
        Unavailable
      </span>
    );
  }
  return null;
}

function buildRowClasses(isCurrent: boolean, hasError: boolean, isResolving: boolean): string {
  const classes = ["queue-row"];
  if (isCurrent) classes.push("is-current");
  if (hasError) classes.push("border border-red-500/35 bg-red-500/5");
  if (isResolving) classes.push("opacity-85");
  return classes.join(" ");
}

function resolveRowMeta(track: Track, isCurrent: boolean, playing: boolean, stopped: boolean) {
  const index = track.originalIndex ?? 0;
  const trackStatus: QueueSongStatus = track.status ?? (track.error ? "error" : "ready");
  const isResolving = trackStatus === "pending" || trackStatus === "loading";
  const showEqualizer = isCurrent && playing && !stopped;
  return {
    index,
    trackStatus,
    isResolving,
    showEqualizer,
    rowClasses: buildRowClasses(isCurrent, Boolean(track.error), isResolving),
    artistText: trackStatus === "loading" ? "Fetching track info…" : track.artist,
    durationText: isResolving ? "—" : formatTime(track.duration),
    removeLabel: isResolving ? `Cancel ${track.title}` : `Remove ${track.title}`,
  };
}

export const QueueTrackRow = memo(function QueueTrackRow({
  track,
  isCurrent,
  status,
  playing,
  stopped,
  user,
  readOnly = false,
  onTogglePlay,
  onSkipTo,
  onRemove,
}: QueueTrackRowProps) {
  const meta = resolveRowMeta(track, isCurrent, playing, stopped);
  const onArtPlay = readOnly
    ? () => {}
    : () => (isCurrent ? onTogglePlay() : onSkipTo(meta.index, track.queueId));

  return (
    <div className={meta.rowClasses}>
      <span
        className={`track-number ${isCurrent ? "text-primary font-semibold flex items-center justify-center" : ""}`}
      >
        {meta.showEqualizer ? (
          <span className="equalizer is-playing" aria-label="Now playing">
            <i />
            <i />
            <i />
          </span>
        ) : (
          String(meta.index + 1).padStart(2, "0")
        )}
      </span>

      <QueueRowArtwork
        track={track}
        trackStatus={meta.trackStatus}
        isCurrent={isCurrent}
        playing={playing}
        readOnly={readOnly}
        onPlayClick={onArtPlay}
      />

      <div className="queue-track-info">
        <h3 className="min-w-0">
          <MarqueeText
            text={track.title}
            className="w-full min-w-0"
            active={isCurrent || undefined}
            hoverOnly={!isCurrent}
          />
        </h3>
        <MarqueeText
          text={meta.artistText}
          className="min-w-0 text-[11px] text-muted-foreground mt-0.5"
          active={isCurrent || undefined}
          hoverOnly={!isCurrent}
        />
        <div className="queue-requester">
          <span>Added by</span>
          <RequesterAvatar
            requestedBy={track.requestedBy}
            requestedAvatar={track.requestedAvatar}
            user={user}
            sizeClass="queue-requester-avatar"
            aiClass="w-3.5 h-3.5 rounded-full bg-[#141c21] p-0.5 border border-[#00E676]/35 !object-contain shrink-0"
            fallbackClass="tiny-avatar !w-3.5 !h-3.5 !text-[7px]"
          />
          <span className="queue-requester-name">{track.requestedBy || "Unknown"}</span>
        </div>
        {track.error && (
          <div
            className="mt-1 flex items-center gap-1 text-[11px] text-red-300"
            title={track.error}
          >
            <AlertTriangle className="h-3 w-3 shrink-0 text-red-400" />
            <span className="truncate">{track.error}</span>
          </div>
        )}
      </div>

      <QueueRowBadge
        trackStatus={meta.trackStatus}
        isCurrent={isCurrent}
        status={status}
        playing={playing}
        hasError={Boolean(track.error)}
      />
      <span className="track-duration">{meta.durationText}</span>
      {!readOnly && (
        <IconControl
          label={meta.removeLabel}
          onClick={() => onRemove(meta.index, track.queueId)}
          className="remove-track"
        >
          <X size={15} />
        </IconControl>
      )}
    </div>
  );
});
