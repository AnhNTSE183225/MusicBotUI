import { memo, useEffect, useRef } from "react";
import {
  AudioLines,
  Headphones,
  Lock,
  MoreHorizontal,
  Pause,
  Play,
  Repeat2,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MarqueeText } from "@/components/MarqueeText";
import { IconControl, RequesterAvatar } from "@/components/music-room/IconControl";
import {
  optimizeThumbnailUrl,
  resolveYoutubeFallbackSrc,
  YOUTUBE_PLACEHOLDER_MAX_WIDTH,
} from "@/lib/youtube";
import { ThemeCardAccent, ThemeStoppedRecord } from "@/components/themes/ThemeDecorations";
import type { ThemeId } from "@/lib/theme";
import type { DiscordUser, PlaybackStatus } from "@/lib/api";
import { formatTime, type Track, type VoteCounts } from "@/types/music";

interface PlayerRoomInfo {
  user: DiscordUser | null;
  guildName: string;
  isGuildAdmin: boolean;
  isVoiceConnected: boolean;
  theme: ThemeId;
  activeTab: "queue" | "lyrics";
}

interface PlayerPlaybackState {
  status?: PlaybackStatus;
  playing: boolean;
  stopped: boolean;
  loop: boolean;
  volume: number;
  position: number;
  getExactPosition?: (() => number) | undefined;
  subscribePosition?: ((listener: (pos: number) => void) => () => void) | undefined;
  votes: VoteCounts;
}

interface PlayerActions {
  onLoop: () => void;
  onTogglePlay: () => void;
  onSkip: () => void;
  onToggleLyrics: () => void;
  onVolumeChange: (val: number) => void;
  onShowTrackDetails: () => void;
}

export interface PlayerPanelProps {
  displayCurrent: Track;
  room: PlayerRoomInfo;
  playback: PlayerPlaybackState;
  actions: PlayerActions;
}

function resolvePlayerStatusLabel(playback: PlayerPlaybackState): string {
  if (playback.stopped) return "PLAYBACK STOPPED";
  if (playback.status === "loading") return "LOADING...";
  return playback.playing ? "NOW PLAYING" : "PAUSED";
}

function resolveControlLabels(playback: PlayerPlaybackState, isVoiceConnected: boolean) {
  if (!isVoiceConnected) {
    return {
      lockTip: "Join voice to control",
      loopLabel: "Join voice to control",
      playLabel: "Join voice to control playback",
      skipLabel: "Join voice to control",
      moreLabel: "Join voice to control",
    };
  }
  return {
    lockTip: undefined,
    loopLabel: playback.loop ? "Disable loop" : "Loop track",
    playLabel: playback.playing ? "Pause playback" : "Play playback",
    skipLabel: "Skip track",
    moreLabel: "More playback options",
  };
}

function PlayerTrackContext({ track, user }: { track: Track; user: DiscordUser | null }) {
  if (!track.requestedBy) {
    return (
      <div className="track-context">
        <span className="tiny-avatar flex items-center justify-center">
          <Headphones size={12} className="text-muted-foreground" />
        </span>
        <span>Ready to play</span>
        <span className="context-dot">·</span>
        <span>Shared queue</span>
      </div>
    );
  }
  return (
    <div className="track-context">
      <RequesterAvatar
        requestedBy={track.requestedBy}
        requestedAvatar={track.requestedAvatar}
        user={user}
      />
      Added by {track.requestedBy}
      {track.album ? (
        <>
          <span className="context-dot">·</span>
          <span>{track.album}</span>
        </>
      ) : null}
    </div>
  );
}

function PlayerProgressBar({
  duration,
  position,
  stopped,
  getExactPosition,
  subscribePosition,
}: {
  duration: number;
  position: number;
  stopped: boolean;
  getExactPosition?: (() => number) | undefined;
  subscribePosition?: ((listener: (pos: number) => void) => () => void) | undefined;
}) {
  const fillRef = useRef<HTMLDivElement>(null);
  const clampedPos = stopped ? 0 : Math.min(position, duration > 0 ? duration : position);

  useEffect(() => {
    const applyRatio = (pos: number) => {
      if (!fillRef.current) return;
      const ratio = stopped || duration <= 0 ? 0 : Math.max(0, Math.min(1, pos / duration));
      fillRef.current.style.transform = `scaleX(${ratio})`;
    };

    applyRatio(getExactPosition ? getExactPosition() : position);
    if (!subscribePosition) return undefined;
    const unsub = subscribePosition((nextPos) => {
      applyRatio(nextPos);
    });
    return unsub;
  }, [duration, position, stopped, getExactPosition, subscribePosition]);

  return (
    <div className="progress-area">
      <div
        className="progress-track"
        role="progressbar"
        aria-label="Track progress"
        aria-valuenow={Math.floor(clampedPos)}
        aria-valuemin={0}
        aria-valuemax={duration}
      >
        <div ref={fillRef} className="progress-fill" />
      </div>
      <div className="time-labels">
        <span>{formatTime(clampedPos)}</span>
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  );
}

function PlayVoteBadge({
  isVoiceConnected,
  showVotes,
  count,
  required,
}: {
  isVoiceConnected: boolean;
  showVotes: boolean;
  count: number;
  required: number;
}) {
  if (!isVoiceConnected) {
    return (
      <span className="player-lock-badge" aria-hidden="true">
        <Lock size={11} />
      </span>
    );
  }
  if (!showVotes) return null;
  return (
    <span className="vote-pill-badge">
      {count}/{required}
    </span>
  );
}

function PlayerControlsBar({
  playback,
  activeTab,
  isVoiceConnected,
  actions,
}: {
  playback: PlayerPlaybackState;
  activeTab: "queue" | "lyrics";
  isVoiceConnected: boolean;
  actions: PlayerActions;
}) {
  const playVoteCount = playback.playing ? playback.votes.pause : playback.votes.resume;
  const playVoteReq =
    (playback.playing ? playback.votes.pauseRequired : playback.votes.resumeRequired) || 1;
  const showPlayVotes = !playback.stopped || playVoteCount > 0;
  const showSkipVotes = isVoiceConnected && (!playback.stopped || playback.votes.skip > 0);
  const labels = resolveControlLabels(playback, isVoiceConnected);

  return (
    <div className="playback-controls" title={labels.lockTip}>
      <IconControl
        label={labels.loopLabel}
        active={playback.loop}
        disabled={!isVoiceConnected}
        onClick={actions.onLoop}
      >
        <Repeat2 />
      </IconControl>
      <div className="relative">
        <Button
          size="icon"
          className="play-button mx-2"
          disabled={!isVoiceConnected}
          aria-label={labels.playLabel}
          title={labels.lockTip}
          onClick={actions.onTogglePlay}
        >
          {playback.playing ? (
            <Pause className="fill-current" />
          ) : (
            <Play className="fill-current" />
          )}
        </Button>
        <PlayVoteBadge
          isVoiceConnected={isVoiceConnected}
          showVotes={showPlayVotes}
          count={playVoteCount}
          required={playVoteReq}
        />
      </div>
      <div className="relative">
        <IconControl label={labels.skipLabel} disabled={!isVoiceConnected} onClick={actions.onSkip}>
          <SkipForward className="fill-current" />
        </IconControl>
        {showSkipVotes && (
          <span className="vote-pill-badge is-skip">
            {playback.votes.skip}/{playback.votes.skipRequired || 1}
          </span>
        )}
      </div>
      <IconControl
        label={activeTab === "lyrics" ? "View queue" : "View lyrics"}
        active={activeTab === "lyrics"}
        onClick={actions.onToggleLyrics}
      >
        <AudioLines />
      </IconControl>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground"
            disabled={!isVoiceConnected}
            title={labels.lockTip}
            aria-label={labels.moreLabel}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={actions.onShowTrackDetails}>Track details</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function PlayerVolumeBar({
  volume,
  isGuildAdmin,
  isVoiceConnected,
  onVolumeChange,
}: {
  volume: number;
  isGuildAdmin: boolean;
  isVoiceConnected: boolean;
  onVolumeChange: (val: number) => void;
}) {
  const canEdit = isVoiceConnected && isGuildAdmin;
  let buttonLabel = volume ? "Mute volume" : "Unmute volume";
  if (!isVoiceConnected) {
    buttonLabel = "Join voice to control";
  } else if (!isGuildAdmin) {
    buttonLabel = "Master volume (Admin only)";
  }
  let sliderLabel = "Master volume (Admin only)";
  if (!isVoiceConnected) {
    sliderLabel = "Join voice to control";
  } else if (isGuildAdmin) {
    sliderLabel = "Master volume";
  }
  return (
    <div className={`volume-controls${!canEdit ? " opacity-70" : ""}`} title={sliderLabel}>
      <IconControl
        label={buttonLabel}
        disabled={!canEdit}
        onClick={() => onVolumeChange(volume ? 0 : 75)}
      >
        {volume ? <Volume2 /> : <VolumeX />}
      </IconControl>
      <Slider
        aria-label={sliderLabel}
        value={[volume]}
        disabled={!canEdit}
        onValueChange={(value) => onVolumeChange(value[0] ?? 0)}
        max={100}
        step={1}
      />
      {!canEdit && <Lock size={12} className="text-muted-foreground shrink-0" aria-hidden="true" />}
      <span className="volume-value">{volume}%</span>
    </div>
  );
}

function PlayerArtworkStage({
  displayCurrent,
  stopped,
  theme,
}: {
  displayCurrent: Track;
  stopped: boolean;
  theme: ThemeId;
}) {
  if (stopped && theme !== "emerald") {
    return (
      <div className="artwork-stage">
        <ThemeStoppedRecord theme={theme} />
      </div>
    );
  }
  const applyFallback = (target: HTMLImageElement) => {
    const fallback = resolveYoutubeFallbackSrc(target.src);
    if (fallback) {
      target.src = fallback;
    }
  };
  return (
    <div className="artwork-stage">
      <img
        key={displayCurrent.id}
        className="album-art"
        src={optimizeThumbnailUrl(displayCurrent.image)}
        alt={`${displayCurrent.title} album artwork`}
        width={1024}
        height={1024}
        onLoad={(e) => {
          if (
            e.currentTarget.naturalWidth > 0 &&
            e.currentTarget.naturalWidth <= YOUTUBE_PLACEHOLDER_MAX_WIDTH
          ) {
            applyFallback(e.currentTarget);
          }
        }}
        onError={(e) => applyFallback(e.currentTarget)}
      />
      {displayCurrent.album ? <span className="album-caption">{displayCurrent.album}</span> : null}
    </div>
  );
}

export const PlayerPanel = memo(function PlayerPanel({
  displayCurrent,
  room,
  playback,
  actions,
}: PlayerPanelProps) {
  const isActivelyPlaying = playback.playing && !playback.stopped;
  const statusLabel = resolvePlayerStatusLabel(playback);

  return (
    <section className="player-panel glass-surface relative" aria-label="Music player">
      <ThemeCardAccent theme={room.theme} drips={["40%", "80%"]} />
      <div className="section-topline">
        <div className="section-label">
          <span className={`equalizer ${isActivelyPlaying ? "is-playing" : ""}`}>
            <i />
            <i />
            <i />
            <i />
          </span>
          {statusLabel}
        </div>
        <span className="source-tag">
          <span className={`source-dot${isActivelyPlaying ? " is-live" : ""}`} /> Stream
        </span>
      </div>

      <div className="player-body">
        <PlayerArtworkStage
          displayCurrent={displayCurrent}
          stopped={playback.stopped}
          theme={room.theme}
        />

        <div className="player-meta-col">
          <div className="track-details">
            <div className="min-w-0 w-full">
              <h2>
                <MarqueeText text={displayCurrent.title} active={!playback.stopped} />
              </h2>
              <div className="track-artist">
                <MarqueeText text={displayCurrent.artist} active={!playback.stopped} />
              </div>
            </div>
          </div>

          <PlayerTrackContext track={displayCurrent} user={room.user} />
          <PlayerProgressBar
            duration={displayCurrent.duration}
            position={playback.position}
            stopped={playback.stopped}
            getExactPosition={playback.getExactPosition}
            subscribePosition={playback.subscribePosition}
          />
          <PlayerControlsBar
            playback={playback}
            activeTab={room.activeTab}
            isVoiceConnected={room.isVoiceConnected}
            actions={actions}
          />
          <PlayerVolumeBar
            volume={playback.volume}
            isGuildAdmin={room.isGuildAdmin}
            isVoiceConnected={room.isVoiceConnected}
            onVolumeChange={actions.onVolumeChange}
          />
          {!room.isVoiceConnected && (
            <span className="listen-in-hint-chip">
              <Lock size={11} aria-hidden="true" />
              Join voice to control
            </span>
          )}
        </div>
      </div>

      <div className="player-footer">
        <Headphones size={14} />
        <span>
          Playing in <strong>{room.guildName}</strong>
        </span>
        <span className="footer-quality">HIGH QUALITY</span>
      </div>
    </section>
  );
});
