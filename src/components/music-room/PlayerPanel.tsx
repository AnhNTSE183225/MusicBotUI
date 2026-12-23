import { memo, useEffect, useRef } from 'react'
import {
  AudioLines,
  Headphones,
  Lock,
  MoreHorizontal,
  Pause,
  Play,
  Repeat2,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { MarqueeText } from '@/components/MarqueeText'
import { IconControl, RequesterAvatar } from '@/components/music-room/IconControl'
import { optimizeThumbnailUrl } from '@/lib/youtube'
import type { DiscordUser, PlaybackStatus } from '@/lib/api'
import { formatTime, type Track, type VoteCounts } from '@/types/music'

export interface PlayerRoomInfo {
  user: DiscordUser | null
  guildName: string
  isGuildAdmin: boolean
  activeTab: 'queue' | 'lyrics'
}

export interface PlayerPlaybackState {
  status?: PlaybackStatus
  playing: boolean
  stopped: boolean
  loop: boolean
  volume: number
  position: number
  getExactPosition?: (() => number) | undefined
  subscribePosition?: ((listener: (pos: number) => void) => () => void) | undefined
  votes: VoteCounts
}

export interface PlayerActions {
  onLoop: () => void
  onTogglePlay: () => void
  onSkip: () => void
  onToggleLyrics: () => void
  onVolumeChange: (val: number) => void
  onShowTrackDetails: () => void
}

export interface PlayerPanelProps {
  displayCurrent: Track
  room: PlayerRoomInfo
  playback: PlayerPlaybackState
  actions: PlayerActions
}

function PlayerTrackContext({ track, user }: { track: Track; user: DiscordUser | null }) {
  if (!track.requestedBy) {
    return (
      <div className="track-context">
        <span className="tiny-avatar flex items-center justify-center"><Headphones size={12} className="text-muted-foreground" /></span>
        <span>Ready to play</span>
        <span className="context-dot">·</span>
        <span>Shared queue</span>
      </div>
    )
  }
  return (
    <div className="track-context">
      <RequesterAvatar requestedBy={track.requestedBy} requestedAvatar={track.requestedAvatar} user={user} />
      Added by {track.requestedBy}
      {track.album ? (<><span className="context-dot">·</span><span>{track.album}</span></>) : null}
    </div>
  )
}

function PlayerProgressBar({
  duration,
  position,
  playing,
  stopped,
  getExactPosition,
  subscribePosition,
}: {
  duration: number
  position: number
  playing: boolean
  stopped: boolean
  getExactPosition?: (() => number) | undefined
  subscribePosition?: ((listener: (pos: number) => void) => () => void) | undefined
}) {
  const fillRef = useRef<HTMLDivElement>(null)
  const clampedPos = stopped ? 0 : (duration > 0 ? Math.min(position, duration) : position)

  useEffect(() => {
    const applyRatio = (pos: number) => {
      if (!fillRef.current) return
      const ratio = stopped || duration <= 0 ? 0 : Math.max(0, Math.min(1, pos / duration))
      fillRef.current.style.transform = `scaleX(${ratio})`
    }

    applyRatio(getExactPosition ? getExactPosition() : position)
    if (!subscribePosition) return
    const unsub = subscribePosition((nextPos) => {
      applyRatio(nextPos)
    })
    return unsub
  }, [duration, position, playing, stopped, getExactPosition, subscribePosition])

  return (
    <div className="progress-area">
      <div className="progress-track" role="progressbar" aria-label="Track progress" aria-valuenow={Math.floor(clampedPos)} aria-valuemin={0} aria-valuemax={duration}>
        <div ref={fillRef} className="progress-fill" />
      </div>
      <div className="time-labels">
        <span>{formatTime(clampedPos)}</span>
        <span>{formatTime(duration)}</span>
      </div>
    </div>
  )
}

function PlayerControlsBar({
  playback,
  activeTab,
  actions,
}: {
  playback: PlayerPlaybackState
  activeTab: 'queue' | 'lyrics'
  actions: PlayerActions
}) {
  const playVoteCount = playback.playing ? playback.votes.pause : playback.votes.resume
  const playVoteReq = (playback.playing ? playback.votes.pauseRequired : playback.votes.resumeRequired) || 1
  return (
    <div className="playback-controls">
      <IconControl label={playback.loop ? 'Disable loop' : 'Loop track'} active={playback.loop} onClick={actions.onLoop}><Repeat2 /></IconControl>
      <IconControl label="Previous track" disabled><SkipBack className="fill-current opacity-50" /></IconControl>
      <div className="relative">
        <Button size="icon" className="play-button mx-2" aria-label={playback.playing ? 'Pause playback' : 'Play playback'} onClick={actions.onTogglePlay}>
          {playback.playing ? <Pause className="fill-current" /> : <Play className="fill-current" />}
        </Button>
        <span className="absolute -top-1 -right-0 text-[11px] font-medium bg-black/60 text-white px-1.5 py-[1px] rounded pointer-events-none border border-white/10">
          {playVoteCount}/{playVoteReq}
        </span>
      </div>
      <div className="relative">
        <IconControl label="Skip track" onClick={actions.onSkip}><SkipForward className="fill-current" /></IconControl>
        <span className="absolute -top-2 -right-3 text-[11px] font-medium bg-black/60 text-white px-1.5 py-[1px] rounded pointer-events-none border border-white/10">
          {playback.votes.skip}/{playback.votes.skipRequired || 1}
        </span>
      </div>
      <IconControl label={activeTab === 'lyrics' ? 'View queue' : 'View lyrics'} active={activeTab === 'lyrics'} onClick={actions.onToggleLyrics}><AudioLines /></IconControl>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label="More playback options"><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={actions.onShowTrackDetails}>Track details</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

function PlayerVolumeBar({
  volume,
  isGuildAdmin,
  onVolumeChange,
}: {
  volume: number
  isGuildAdmin: boolean
  onVolumeChange: (val: number) => void
}) {
  const buttonLabel = !isGuildAdmin ? 'Master volume (Admin only)' : (volume ? 'Mute volume' : 'Unmute volume')
  const sliderLabel = isGuildAdmin ? 'Master volume' : 'Master volume (Admin only)'
  return (
    <div className={`volume-controls${!isGuildAdmin ? ' opacity-75' : ''}`} title={sliderLabel}>
      <IconControl label={buttonLabel} disabled={!isGuildAdmin} onClick={() => onVolumeChange(volume ? 0 : 75)}>
        {volume ? <Volume2 /> : <VolumeX />}
      </IconControl>
      <Slider aria-label={sliderLabel} value={[volume]} disabled={!isGuildAdmin} onValueChange={(value) => onVolumeChange(value[0] ?? 0)} max={100} step={1} />
      {!isGuildAdmin && <Lock size={12} className="text-muted-foreground shrink-0" aria-hidden="true" />}
      <span className="volume-value">{volume}%</span>
    </div>
  )
}

export const PlayerPanel = memo(function PlayerPanel({ displayCurrent, room, playback, actions }: PlayerPanelProps) {
  const isLoading = !playback.stopped && playback.status === 'loading'
  const statusLabel = playback.stopped
    ? 'PLAYBACK STOPPED'
    : isLoading
      ? 'LOADING...'
      : playback.playing
        ? 'NOW PLAYING'
        : 'PAUSED'

  return (
    <section className="player-panel glass-surface" aria-label="Music player">
      <div className="section-topline">
        <div className="section-label">
          <span className={`equalizer ${playback.playing && !playback.stopped ? 'is-playing' : ''}`}><i /><i /><i /><i /></span>
          {statusLabel}
        </div>
        <span className="source-tag"><span className="source-dot" /> Stream</span>
      </div>

      <div className="artwork-stage">
        <img
          key={displayCurrent.id}
          className="album-art"
          src={optimizeThumbnailUrl(displayCurrent.image)}
          alt={`${displayCurrent.title} album artwork`}
          width={1024}
          height={1024}
          onError={(e) => {
            const target = e.currentTarget
            if (target.src.includes('/maxresdefault.jpg')) {
              target.src = target.src.replace('/maxresdefault.jpg', '/mqdefault.jpg')
            }
          }}
        />
        <span className="album-caption">{displayCurrent.album}</span>
      </div>

      <div className="track-details">
        <div className="min-w-0 w-full">
          <h2><MarqueeText text={displayCurrent.title} active={!playback.stopped} /></h2>
          <div className="track-artist"><MarqueeText text={displayCurrent.artist} active={!playback.stopped} /></div>
        </div>
      </div>

      <PlayerTrackContext track={displayCurrent} user={room.user} />
      <PlayerProgressBar
        duration={displayCurrent.duration}
        position={playback.position}
        playing={playback.playing}
        stopped={playback.stopped}
        getExactPosition={playback.getExactPosition}
        subscribePosition={playback.subscribePosition}
      />
      <PlayerControlsBar playback={playback} activeTab={room.activeTab} actions={actions} />
      <PlayerVolumeBar volume={playback.volume} isGuildAdmin={room.isGuildAdmin} onVolumeChange={actions.onVolumeChange} />

      <div className="player-footer">
        <Headphones size={14} />
        <span>Playing in <strong>{room.guildName}</strong></span>
        <span className="footer-quality">HIGH QUALITY</span>
      </div>
    </section>
  )
})
