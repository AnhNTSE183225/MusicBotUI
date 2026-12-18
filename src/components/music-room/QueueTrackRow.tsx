import { AlertTriangle, Pause, Play, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MarqueeText } from '@/components/MarqueeText'
import { IconControl, RequesterAvatar } from '@/components/music-room/IconControl'
import { optimizeThumbnailUrl } from '@/lib/youtube'
import type { DiscordUser, PlaybackStatus } from '@/lib/api'
import { formatTime, type Track } from '@/types/music'

interface QueueTrackRowProps {
  track: Track
  isCurrent: boolean
  status?: PlaybackStatus
  playing: boolean
  stopped: boolean
  user: DiscordUser | null
  onTogglePlay: () => void
  onSkipTo: (index: number) => void
  onRemove: (index: number) => void
}

function QueueRowArtwork({
  track,
  isCurrent,
  playing,
  onPlayClick,
}: {
  track: Track
  isCurrent: boolean
  playing: boolean
  onPlayClick: () => void
}) {
  const playLabel = isCurrent ? (playing ? 'Pause' : 'Resume') : `Play ${track.title} next`
  return (
    <div className="queue-art">
      <img
        src={optimizeThumbnailUrl(track.image)}
        alt=""
        loading="lazy"
        width={56}
        height={56}
        onError={(e) => {
          const target = e.currentTarget
          if (target.src.includes('/maxresdefault.jpg')) {
            target.src = target.src.replace('/maxresdefault.jpg', '/mqdefault.jpg')
          }
        }}
      />
      <Button variant="ghost" size="icon" aria-label={playLabel} className="queue-play" onClick={onPlayClick}>
        {isCurrent && playing ? <Pause className="fill-current" /> : <Play className="fill-current" />}
      </Button>
    </div>
  )
}

function QueueRowBadge({
  isCurrent,
  status,
  playing,
  hasError,
}: {
  isCurrent: boolean
  status?: PlaybackStatus
  playing: boolean
  hasError: boolean
}) {
  if (isCurrent) {
    const label = status === 'loading' ? 'LOADING...' : playing ? 'NOW PLAYING' : 'PAUSED'
    return <span className="now-playing-badge">{label}</span>
  }
  if (hasError) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-red-500/40 bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-300 shrink-0">
        Unavailable
      </span>
    )
  }
  return null
}

export function QueueTrackRow({
  track,
  isCurrent,
  status,
  playing,
  stopped,
  user,
  onTogglePlay,
  onSkipTo,
  onRemove,
}: QueueTrackRowProps) {
  const index = track.originalIndex ?? 0
  const showEqualizer = isCurrent && playing && !stopped

  return (
    <div className={`queue-row ${isCurrent ? 'is-current' : ''} ${track.error ? 'border border-red-500/35 bg-red-500/5' : ''}`}>
      <span className={`track-number ${isCurrent ? 'text-primary font-semibold flex items-center justify-center' : ''}`}>
        {showEqualizer ? (
          <span className="equalizer is-playing" aria-label="Now playing"><i /><i /><i /></span>
        ) : (
          String(index + 1).padStart(2, '0')
        )}
      </span>

      <QueueRowArtwork
        track={track}
        isCurrent={isCurrent}
        playing={playing}
        onPlayClick={() => (isCurrent ? onTogglePlay() : onSkipTo(index))}
      />

      <div className="queue-track-info">
        <h3 className="min-w-0">
          <MarqueeText text={track.title} className="w-full min-w-0" active={isCurrent || undefined} hoverOnly={!isCurrent} />
        </h3>
        <MarqueeText text={track.artist} className="min-w-0 text-[11px] text-muted-foreground mt-0.5" active={isCurrent || undefined} hoverOnly={!isCurrent} />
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
          <span className="queue-requester-name">{track.requestedBy || 'Unknown'}</span>
        </div>
        {track.error && (
          <div className="mt-1 flex items-center gap-1 text-[11px] text-red-300" title={track.error}>
            <AlertTriangle className="h-3 w-3 shrink-0 text-red-400" />
            <span className="truncate">{track.error}</span>
          </div>
        )}
      </div>

      <QueueRowBadge isCurrent={isCurrent} status={status} playing={playing} hasError={Boolean(track.error)} />
      <span className="track-duration">{formatTime(track.duration)}</span>
      <IconControl label={`Remove ${track.title}`} onClick={() => onRemove(index)} className="remove-track">
        <X size={15} />
      </IconControl>
    </div>
  )
}
