import { memo, type FormEvent, type RefObject } from 'react'
import {
  AlertTriangle,
  AudioLines,
  ListMusic,
  Loader2,
  Lock,
  MoreHorizontal,
  Music2,
  Plus,
  Radio,
  RefreshCw,
  Settings2,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { MarqueeText } from '@/components/MarqueeText'
import { QueueTrackRow } from '@/components/music-room/QueueTrackRow'
import { LyricsView } from '@/components/music-room/LyricsView'
import { ThemeCardAccent, ThemeCornerAccent, ThemeEmptyQueueArt } from '@/components/themes/ThemeDecorations'
import type { ThemeId } from '@/lib/theme'
import { isYouTubePlaylistUrl } from '@/lib/youtube'
import type { AIAutoQueueConfig, DiscordUser, PlaybackStatus } from '@/lib/api'
import type { LyricLine, LyricsData, Track } from '@/types/music'

export interface QueueListSnapshot {
  queue: Track[]
  paginatedQueue: Track[]
  current: Track | null
  queueIndex: number
  status?: PlaybackStatus
  playing: boolean
  stopped: boolean
  totalSeconds: number
  validCurrentPage: number
  totalPages: number
}

export interface AddTrackState {
  query: string
  processingCount: number
  activeTrackError: string | null
  onQueryChange: (val: string) => void
  onSubmitAddSong: (e: FormEvent) => void
  onOpenPlaylistModal: (initialUrl: string) => void
  onDismissTrackError: () => void
}

export interface AiBannerState {
  aiConfig: AIAutoQueueConfig | null
  aiAutoEnabled: boolean
  displayPrompt: string
  authorName: string
  authorAvatar: string | null
  onOpenAiTab: (tab: 'search' | 'autoqueue') => void
  onToggleAutoQueue: () => void
}

export interface LyricsPanelState {
  lyrics: LyricsData | null
  lyricsLoading: boolean
  userOffset: number
  effectiveTime: number
  activeLineIndex: number
  activeLineRef: RefObject<HTMLDivElement | null>
  lyricsContainerRef: RefObject<HTMLDivElement | null>
  onRefreshLyrics: () => void
  onLyricsScroll: () => void
  onSyncToLine: (line: LyricLine) => void
  onAdjustOffset: (delta: number) => void
  onResetOffset: () => void
}

export interface QueuePanelActions {
  onTabChange: (tab: 'queue' | 'lyrics') => void
  onTogglePlay: () => void
  onSkipTo: (index: number, queueId?: string) => void
  onRemove: (index: number, queueId?: string) => void
  onClearQueue: () => void
  onPageChange: (page: number) => void
}

export interface QueueAndLyricsPanelProps {
  queuePanelRef: RefObject<HTMLDivElement | null>
  user: DiscordUser | null
  activeTab: 'queue' | 'lyrics'
  isVoiceConnected: boolean
  theme: ThemeId
  summoned: boolean
  queueData: QueueListSnapshot
  addTrack: AddTrackState
  aiBanner: AiBannerState
  lyricsState: LyricsPanelState
  actions: QueuePanelActions
}

function AddTrackBar({ addTrack, isVoiceConnected }: { addTrack: AddTrackState; isVoiceConnected: boolean }) {
  if (!isVoiceConnected) {
    return (
      <div className="add-track is-locked" title="Join voice to control" aria-disabled="true">
        <Lock size={15} className="shrink-0" aria-hidden="true" />
        <span className="text-[13px]">Join a voice channel to add songs</span>
      </div>
    )
  }
  const isProcessing = addTrack.processingCount > 0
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
                const trimmed = addTrack.query.trim()
                if (isYouTubePlaylistUrl(trimmed)) {
                  addTrack.onOpenPlaylistModal(trimmed)
                  addTrack.onQueryChange('')
                } else {
                  addTrack.onOpenPlaylistModal('')
                }
              }}
            >
              <ListMusic size={16} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Add playlist</TooltipContent>
        </Tooltip>
        <Button size="icon" aria-label="Add to queue" disabled={!addTrack.query.trim()} type="submit">
          <Plus />
        </Button>
      </form>
      {isProcessing && (
        <div role="status" aria-live="polite" className="queue-processing-banner mb-3 flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-300">
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
          <span className="truncate">
            Processing {addTrack.processingCount} queued track{addTrack.processingCount === 1 ? '' : 's'} in background…
          </span>
        </div>
      )}
      {addTrack.activeTrackError && (
        <div role="alert" className="mb-3 flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2.5 text-xs text-red-200">
          <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-red-300">Video unavailable or playback error</div>
            <p className="mt-0.5 break-words text-red-200/90">{addTrack.activeTrackError}</p>
          </div>
          <button type="button" aria-label="Dismiss playback error" onClick={addTrack.onDismissTrackError} className="text-red-300/80 hover:text-red-100 shrink-0 cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </>
  )
}

function getHeadingTooltips(
  isVoiceConnected: boolean,
  summoned: boolean,
  aiBanner: AiBannerState,
) {
  if (!isVoiceConnected) {
    const lock = 'Join voice to control'
    return { autoFill: lock, search: lock, settings: lock, menu: lock }
  }
  let autoFill = 'Turn on AI Auto-fill'
  if (!summoned) {
    autoFill = 'Summon bot to voice before enabling Auto-fill'
  } else if (aiBanner.aiAutoEnabled) {
    autoFill = `Auto-fill is ON ("${aiBanner.aiConfig?.prompt || 'Active'}") — click to turn off`
  }
  const settings = aiBanner.aiConfig?.prompt
    ? `Current Auto-fill vibe: "${aiBanner.aiConfig.prompt}" (Click to edit rules)`
    : 'Auto-fill Rules & Settings'
  return {
    autoFill,
    search: 'Describe a vibe to search & preview AI song suggestions',
    settings,
    menu: undefined,
  }
}

function QueuePanelOptionsMenu({
  activeTab,
  isVoiceConnected,
  userOffset,
  menuTitle,
  onClearQueue,
  onRefreshLyrics,
  onResetOffset,
}: {
  activeTab: 'queue' | 'lyrics'
  isVoiceConnected: boolean
  userOffset: number
  menuTitle?: string
  onClearQueue: () => void
  onRefreshLyrics: () => void
  onResetOffset: () => void
}) {
  const disableTrigger = !isVoiceConnected && activeTab === 'queue'
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button aria-label={menuTitle || 'Panel options'} disabled={disableTrigger} title={disableTrigger ? menuTitle : undefined} className="queue-options-btn">
          <MoreHorizontal size={18} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {activeTab === 'queue' ? (
          <DropdownMenuItem disabled={!isVoiceConnected} onClick={onClearQueue}><Trash2 />Clear queue</DropdownMenuItem>
        ) : (
          <>
            <DropdownMenuItem onClick={onRefreshLyrics}><RefreshCw />Refresh lyrics</DropdownMenuItem>
            {userOffset !== 0 && <DropdownMenuItem disabled={!isVoiceConnected} onClick={onResetOffset}>Reset sync offset</DropdownMenuItem>}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function QueuePanelHeading({
  queueLength,
  activeTab,
  isVoiceConnected,
  summoned,
  aiBanner,
  userOffset,
  onClearQueue,
  onRefreshLyrics,
  onResetOffset,
}: {
  queueLength: number
  activeTab: 'queue' | 'lyrics'
  isVoiceConnected: boolean
  summoned: boolean
  aiBanner: AiBannerState
  userOffset: number
  onClearQueue: () => void
  onRefreshLyrics: () => void
  onResetOffset: () => void
}) {
  const tips = getHeadingTooltips(isVoiceConnected, summoned, aiBanner)
  const autoIndicator = aiBanner.aiAutoEnabled ? 'ON' : 'OFF'

  return (
    <div className="queue-heading">
      <div>
        <h2>
          Up next <span className="queue-count">{queueLength}</span>
          {aiBanner.aiConfig?.enabled && (
            <span className="ai-active-badge" title="AI Auto-Queue is active"><Sparkles size={11} /> AI</span>
          )}
        </h2>
        <p>Your shared soundtrack.</p>
      </div>
      <div className="flex items-center gap-1">
        <div className="flex items-center gap-1.5">
          <button id="ai-search-preview-btn" aria-label="AI Search & Preview" onClick={() => aiBanner.onOpenAiTab('search')} disabled={!isVoiceConnected} className="ai-search-preview-btn" title={tips.search}>
            <Sparkles size={13} className="ai-search-sparkle text-primary" /><span>AI Search</span>
          </button>
          <div className="ai-outside-control">
            <button id="ai-auto-toggle-outside" role="switch" aria-checked={aiBanner.aiAutoEnabled} onClick={aiBanner.onToggleAutoQueue} disabled={!isVoiceConnected || !summoned} className={`ai-outside-switch ${aiBanner.aiAutoEnabled ? 'is-active' : ''}`} title={tips.autoFill}>
              <Radio size={12} className={aiBanner.aiAutoEnabled ? 'text-primary' : ''} />
              <span className="ai-outside-label">Auto-fill</span>
              <span className={`ai-outside-indicator ${aiBanner.aiAutoEnabled ? 'on' : 'off'}`}>{autoIndicator}</span>
            </button>
            <button id="ai-autoqueue-btn" aria-label="AI Auto-Queue" onClick={() => aiBanner.onOpenAiTab('autoqueue')} disabled={!isVoiceConnected} className={`ai-outside-settings-btn ${aiBanner.aiConfig?.enabled ? 'text-primary' : ''}`} title={tips.settings}>
              <Settings2 size={13} />
            </button>
          </div>
        </div>
        <QueuePanelOptionsMenu
          activeTab={activeTab}
          isVoiceConnected={isVoiceConnected}
          userOffset={userOffset}
          menuTitle={tips.menu}
          onClearQueue={onClearQueue}
          onRefreshLyrics={onRefreshLyrics}
          onResetOffset={onResetOffset}
        />
      </div>
    </div>
  )
}

function QueuePanelTabBar({
  activeTab,
  queueData,
  lyricsState,
  onTabChange,
}: {
  activeTab: 'queue' | 'lyrics'
  queueData: QueueListSnapshot
  lyricsState: LyricsPanelState
  onTabChange: (tab: 'queue' | 'lyrics') => void
}) {
  const providerLabel = lyricsState.lyrics?.provider
    ? `${lyricsState.lyrics.provider.toUpperCase()} ${lyricsState.lyrics.type === 'syllable' ? '• SYLLABLE' : '• SYNCED'}`
    : ''

  return (
    <div className="queue-tabs">
      <div className="tab-pill-group">
        <Button variant="ghost" className={`queue-tab ${activeTab === 'queue' ? 'active-tab' : ''}`} onClick={() => onTabChange('queue')}>
          <ListMusic size={14} className="mr-1.5" />Queue<span className="tab-badge">{queueData.queue.length}</span>
        </Button>
        <Button variant="ghost" className={`queue-tab ${activeTab === 'lyrics' ? 'active-tab' : ''}`} onClick={() => onTabChange('lyrics')}>
          <AudioLines size={14} className="mr-1.5" />Lyrics{lyricsState.lyrics && <span className="tab-indicator-dot" title="Lyrics synced" />}
        </Button>
      </div>
      {activeTab === 'queue' ? (
        <span>{`${Math.round(queueData.totalSeconds / 60)} min`}</span>
      ) : (
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">{providerLabel}</span>
          {!queueData.stopped && queueData.current && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Refresh lyrics" className="h-6 w-6 text-muted-foreground hover:text-foreground" onClick={lyricsState.onRefreshLyrics} disabled={lyricsState.lyricsLoading}>
                  <RefreshCw size={12} className={lyricsState.lyricsLoading ? 'animate-spin' : ''} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Refresh lyrics</TooltipContent>
            </Tooltip>
          )}
        </div>
      )}
    </div>
  )
}

function AutoQueueVibeBanner({ aiBanner }: { aiBanner: AiBannerState }) {
  if (!aiBanner.displayPrompt) return null
  return (
    <div className="autoqueue-vibe-banner" onClick={() => aiBanner.onOpenAiTab('autoqueue')} role="button" tabIndex={0} title="Click to view or edit Auto-fill rules & vibe">
      <div className="autoqueue-vibe-label">
        <Radio size={11} className={aiBanner.aiAutoEnabled ? 'text-primary' : 'text-muted-foreground'} />
        <span>Auto-queue:</span>
      </div>
      <div className="autoqueue-vibe-prompt-wrap">
        <MarqueeText text={aiBanner.displayPrompt} speed={22} className="autoqueue-prompt-marquee" contentClassName="text-[12px] font-medium text-foreground" />
      </div>
      <div className="autoqueue-vibe-author">
        <span className="autoqueue-vibe-sep">set by</span>
        {aiBanner.authorAvatar ? <img src={aiBanner.authorAvatar} alt="" className="autoqueue-author-avatar" /> : <div className="autoqueue-author-fallback"><User size={10} /></div>}
        <span className="autoqueue-author-name">{aiBanner.authorName}</span>
      </div>
    </div>
  )
}

function QueueTrackListViewInner({
  queueData,
  user,
  readOnly,
  theme,
  onTogglePlay,
  onSkipTo,
  onRemove,
  onPageChange,
}: {
  queueData: QueueListSnapshot
  user: DiscordUser | null
  readOnly: boolean
  theme: ThemeId
  onTogglePlay: () => void
  onSkipTo: (index: number, queueId?: string) => void
  onRemove: (index: number, queueId?: string) => void
  onPageChange: (page: number) => void
}) {
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className={`queue-list ${queueData.totalPages > 1 ? 'has-pagination' : ''}`}>
        {queueData.paginatedQueue.map((track) => {
          const isCurrent = !queueData.stopped && (
            queueData.queueIndex >= 0
              ? track.originalIndex === queueData.queueIndex
              : Boolean(queueData.current) && track.title === queueData.current?.title
          )
          return (
            <QueueTrackRow
              key={track.id}
              track={track}
              isCurrent={isCurrent}
              status={queueData.status}
              playing={queueData.playing}
              stopped={queueData.stopped}
              user={user}
              readOnly={readOnly}
              onTogglePlay={onTogglePlay}
              onSkipTo={onSkipTo}
              onRemove={onRemove}
            />
          )
        })}
        {!queueData.queue.length && (
          <div className="empty-queue">
            <ThemeEmptyQueueArt theme={theme} />
            <h3>A little quiet in here.</h3>
            <p>No tracks in the queue.</p>
          </div>
        )}
      </div>
      {queueData.totalPages > 1 && (
        <div className="queue-pagination">
          <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground" disabled={queueData.validCurrentPage === 1} onClick={() => onPageChange(Math.max(1, queueData.validCurrentPage - 1))}>Previous</Button>
          <span className="text-xs text-muted-foreground font-medium">Page {queueData.validCurrentPage} of {queueData.totalPages}</span>
          <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground" disabled={queueData.validCurrentPage === queueData.totalPages} onClick={() => onPageChange(Math.min(queueData.totalPages, queueData.validCurrentPage + 1))}>Next</Button>
        </div>
      )}
      <div className="queue-bottom"><ListMusic size={15} /><span>{queueData.queue.length} tracks in the queue</span><span className="queue-bottom-dot" /><span>Made for sharing</span></div>
    </div>
  )
}
const QueueTrackListView = memo(QueueTrackListViewInner)

export function QueueAndLyricsPanel({
  queuePanelRef,
  user,
  activeTab,
  isVoiceConnected,
  theme,
  summoned,
  queueData,
  addTrack,
  aiBanner,
  lyricsState,
  actions,
}: QueueAndLyricsPanelProps) {
  return (
    <section ref={queuePanelRef} className="queue-panel glass-surface relative" aria-label="Track queue and lyrics">
      <ThemeCardAccent theme={theme} drips={['18%', '76%']} />
      <ThemeCornerAccent theme={theme} />
      <QueuePanelHeading
        queueLength={queueData.queue.length}
        activeTab={activeTab}
        isVoiceConnected={isVoiceConnected}
        summoned={summoned}
        aiBanner={aiBanner}
        userOffset={lyricsState.userOffset}
        onClearQueue={actions.onClearQueue}
        onRefreshLyrics={lyricsState.onRefreshLyrics}
        onResetOffset={lyricsState.onResetOffset}
      />
      <QueuePanelTabBar activeTab={activeTab} queueData={queueData} lyricsState={lyricsState} onTabChange={actions.onTabChange} />
      <AutoQueueVibeBanner aiBanner={aiBanner} />
      {activeTab === 'queue' && <AddTrackBar addTrack={addTrack} isVoiceConnected={isVoiceConnected} />}
      {activeTab === 'queue' ? (
        <QueueTrackListView
          queueData={queueData}
          user={user}
          readOnly={!isVoiceConnected}
          theme={theme}
          onTogglePlay={actions.onTogglePlay}
          onSkipTo={actions.onSkipTo}
          onRemove={actions.onRemove}
          onPageChange={actions.onPageChange}
        />
      ) : (
        <LyricsView
          lyrics={lyricsState.lyrics}
          lyricsLoading={lyricsState.lyricsLoading}
          stopped={queueData.stopped}
          current={queueData.current}
          userOffset={lyricsState.userOffset}
          effectiveTime={lyricsState.effectiveTime}
          activeLineIndex={lyricsState.activeLineIndex}
          readOnly={!isVoiceConnected}
          activeLineRef={lyricsState.activeLineRef}
          lyricsContainerRef={lyricsState.lyricsContainerRef}
          onScroll={lyricsState.onLyricsScroll}
          onRefresh={lyricsState.onRefreshLyrics}
          onSyncToLine={lyricsState.onSyncToLine}
          onAdjustOffset={lyricsState.onAdjustOffset}
          onResetOffset={lyricsState.onResetOffset}
        />
      )}
    </section>
  )
}
