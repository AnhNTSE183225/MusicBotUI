import { createFileRoute } from '@tanstack/react-router'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CalendarDays, CircleHelp, Github, Music2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'
import { optimizeThumbnailUrl } from '@/lib/youtube'
import { PlaylistModal } from '@/components/PlaylistModal'
import { PatchNotesModal } from '@/components/PatchNotesModal'
import { PulsePlanPromo } from '@/components/PulsePlanPromo'
import { ScheduleView } from '@/components/ScheduleView'
import { RoomHeader } from '@/components/music-room/RoomHeader'
import { PlayerPanel } from '@/components/music-room/PlayerPanel'
import { QueueAndLyricsPanel } from '@/components/music-room/QueueAndLyricsPanel'
import { AiAssistantDialog } from '@/components/music-room/AiAssistantDialog'
import {
  AuthGateOverlay,
  DragDropOverlay,
  RoomInfoDialog,
  SessionBand,
  VoiceGateOverlay,
} from '@/components/music-room/RoomOverlays'
import {
  SCHEDULE_TEMPORARILY_DISABLED,
  useMusicRoomController,
  type MusicRoomController,
} from '@/hooks/useMusicRoomController'
import type { LyricLine, LyricWord, LyricsData, Track } from '@/types/music'

export { optimizeThumbnailUrl }
export type { Track, LyricWord, LyricLine, LyricsData }

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: 'MusicBỏTúi — Your shared listening room' },
      { name: 'description', content: 'Your Discord listening room. An artwork-first MusicBỏTúi player with playback controls and a shared queue.' },
      { property: 'og:title', content: 'MusicBỏTúi — Your shared listening room' },
      { property: 'og:description', content: 'A beautiful space for the music you share on Discord with MusicBỏTúi.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
  }),
  component: MusicRoom,
})

function useRoomViewIndicator(roomView: 'room' | 'schedule', pendingInvites: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false })

  const update = useCallback(() => {
    const active = ref.current?.querySelector<HTMLButtonElement>(`button[data-view="${roomView}"]`)
    if (active) setIndicator({ left: active.offsetLeft, width: active.offsetWidth, ready: true })
  }, [roomView])

  useLayoutEffect(() => { update() }, [update, pendingInvites])
  useEffect(() => {
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [update])

  return { ref, indicator }
}

function PageIntroBar({
  roomView,
  currentGuildName,
  pendingInvites,
  onSwitchToRoom,
  onSwitchToSchedule,
}: {
  roomView: 'room' | 'schedule'
  currentGuildName: string
  pendingInvites: number
  onSwitchToRoom: () => void
  onSwitchToSchedule: () => void
}) {
  const roomSwitch = useRoomViewIndicator(roomView, pendingInvites)
  const eyebrow = roomView === 'schedule'
    ? (SCHEDULE_TEMPORARILY_DISABLED ? 'PULSEPLAN · SHARED EVENT SCHEDULER' : `${currentGuildName.toUpperCase()} · SERVER CALENDAR`)
    : 'GOOD MUSIC. BETTER COMPANY.'
  const heading = roomView === 'schedule'
    ? (SCHEDULE_TEMPORARILY_DISABLED ? 'Schedule moved to PulsePlan' : 'Schedule')
    : 'Your listening room'

  return (
    <div className="page-intro">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{heading}<span className="heading-dot">.</span></h1>
      </div>
      <div ref={roomSwitch.ref} className="room-view-switch" role="tablist" aria-label="Section">
        <div
          className="room-view-switch-indicator"
          style={{ transform: `translateX(${roomSwitch.indicator.left}px)`, width: `${roomSwitch.indicator.width}px`, opacity: roomSwitch.indicator.ready ? 1 : 0 }}
        />
        <button role="tab" data-view="room" aria-selected={roomView === 'room'} className={roomView === 'room' ? 'is-active' : ''} onClick={onSwitchToRoom}>
          <Music2 size={14} />Listening room
        </button>
        <button role="tab" data-view="schedule" aria-selected={roomView === 'schedule'} className={roomView === 'schedule' ? 'is-active' : ''} onClick={onSwitchToSchedule}>
          <CalendarDays size={14} />Schedule
          {pendingInvites > 0 && <span className="tab-badge" aria-label={`${pendingInvites} invites need a response`}>{pendingInvites}</span>}
        </button>
      </div>
    </div>
  )
}

function MusicRoomWorkspace({ r }: { r: MusicRoomController }) {
  const { session, ai, stream, lyricsState, controls } = r
  return (
    <div className="music-layout">
      <PlayerPanel
        displayCurrent={r.displayCurrent}
        room={{ user: session.user, guildName: session.currentGuildName, isGuildAdmin: session.isGuildAdmin, activeTab: r.activeTab }}
        playback={{ status: stream.playbackStatus, playing: stream.playing, stopped: stream.stopped, loop: stream.loop, volume: stream.volume, position: stream.position, votes: stream.votes }}
        actions={{
          onLoop: () => { void controls.handleLoop() },
          onTogglePlay: () => { void controls.handleTogglePlay() },
          onSkip: () => { void controls.handleSkip() },
          onToggleLyrics: r.toggleLyrics,
          onVolumeChange: (v) => { void controls.handleVolume(v) },
          onShowTrackDetails: () => r.setNotice(`${r.displayCurrent.title} · ${r.displayCurrent.artist}`),
        }}
      />

      <QueueAndLyricsPanel
        queuePanelRef={r.queuePanelRef}
        user={session.user}
        activeTab={r.activeTab}
        isVoiceConnected={session.isVoiceConnected}
        summoned={session.summoned}
        queueData={{
          queue: stream.queue, paginatedQueue: r.paginatedQueue, current: stream.current,
          queueIndex: stream.queueIndex, status: stream.playbackStatus, playing: stream.playing, stopped: stream.stopped,
          totalSeconds: r.totalSeconds, validCurrentPage: r.validCurrentPage, totalPages: r.totalPages,
        }}
        addTrack={{
          query: controls.query, isAddingSong: controls.isAddingSong, pendingSongQuery: controls.pendingSongQuery,
          activeTrackError: r.activeTrackError, onQueryChange: controls.setQuery,
          onSubmitAddSong: (e) => { void controls.handleAddSong(e) },
          onOpenPlaylistModal: (url) => { r.setPlaylistModalInitialUrl(url); r.setPlaylistModalOpen(true) },
          onDismissTrackError: r.dismissTrackError,
        }}
        aiBanner={{
          aiConfig: ai.aiConfig, aiAutoEnabled: ai.aiAutoEnabled, displayPrompt: r.autoQueueDisplayPrompt,
          authorName: r.autoQueueAuthorName, authorAvatar: r.autoQueueAuthorAvatar,
          onOpenAiTab: (tab) => ai.openPanel(tab), onToggleAutoQueue: r.toggleAutoQueue,
        }}
        lyricsState={{
          lyrics: lyricsState.lyrics, lyricsLoading: lyricsState.lyricsLoading, userOffset: lyricsState.userOffset,
          effectiveTime: lyricsState.effectiveTime, activeLineIndex: lyricsState.activeLineIndex,
          activeLineRef: lyricsState.activeLineRef, lyricsContainerRef: lyricsState.lyricsContainerRef,
          onRefreshLyrics: () => { void lyricsState.fetchLyrics(false) },
          onLyricsScroll: lyricsState.handleLyricsScroll, onSyncToLine: lyricsState.handleSyncToLine,
          onAdjustOffset: lyricsState.adjustOffset, onResetOffset: lyricsState.resetOffset,
        }}
        actions={{
          onTabChange: r.handleTabChange,
          onTogglePlay: () => { void controls.handleTogglePlay() },
          onSkipTo: (idx) => { void controls.handleSkipTo(idx) },
          onRemove: (idx) => { void controls.handleRemove(idx) },
          onClearQueue: () => { void controls.handleClearQueue() },
          onPageChange: (page) => r.setPageOverride({ queueIndex: stream.queueIndex, page }),
        }}
      />
    </div>
  )
}

function MusicRoomModals({ r }: { r: MusicRoomController }) {
  const { session } = r
  const showVoiceGate = session.isAuthLoaded && session.user && !session.isVoiceConnected && session.roomView === 'room'
  return (
    <>
      {session.isAuthLoaded && !session.user && <AuthGateOverlay />}
      {showVoiceGate && (
        <VoiceGateOverlay
          user={session.user}
          currentGuild={session.currentGuild}
          isCheckingVoice={session.isCheckingVoice}
          onRefreshVoice={() => { void session.refreshVoiceStatus(true) }}
          onOpenSchedule={() => session.setRoomView('schedule')}
        />
      )}
      {r.notice && (
        <div className="notice" role="status">
          {r.notice}
          <Button variant="ghost" size="icon" aria-label="Dismiss notification" onClick={() => r.setNotice('')}><X /></Button>
        </div>
      )}
      <RoomInfoDialog
        dialog={r.dialog}
        isVoiceConnected={session.isVoiceConnected}
        youtubeCookies={r.youtubeCookies}
        onChangeDialog={r.setDialog}
      />
      {r.isDraggingOver && <DragDropOverlay />}
      <PlaylistModal
        open={r.playlistModalOpen}
        onOpenChange={r.setPlaylistModalOpen}
        currentGuildId={session.currentGuildId}
        isVoiceConnected={session.isVoiceConnected}
        initialUrl={r.playlistModalInitialUrl}
        onSuccess={(count, title) => { r.setNotice(`Added ${count} song(s) from "${title}" to queue`); r.setPlaylistModalInitialUrl('') }}
        onError={(msg) => r.setNotice(msg)}
      />
      <PatchNotesModal open={r.patchNotesOpen} onOpenChange={r.setPatchNotesOpen} />
    </>
  )
}

function MusicRoom() {
  const r = useMusicRoomController()
  const { session, ai, stream, controls } = r

  const cookieState = r.youtubeCookies.isAdmin ? r.youtubeCookies.status?.state : null
  const cookieAlertState = cookieState === 'expired' || cookieState === 'expiring_soon' ? cookieState : null

  return (
    <TooltipProvider delayDuration={200}>
      <div className="music-app">
        <div className="ambient-art" aria-hidden="true"><img src={r.displayCurrent.image} alt="" /></div>
        <div className="ambient-shade" aria-hidden="true" />
        <RoomHeader
          user={session.user}
          isAuthLoaded={session.isAuthLoaded}
          guilds={session.guilds}
          currentGuildId={session.currentGuildId}
          currentGuildName={session.currentGuildName}
          currentVoiceChannelName={session.currentVoiceChannelName}
          isVoiceConnected={session.isVoiceConnected}
          unreadCount={r.unreadCount}
          activeKeysCount={ai.activeKeysCount}
          totalKeysCount={ai.totalKeysCount}
          cookieAlertState={cookieAlertState}
          onSelectGuild={session.selectGuild}
          onOpenPatchNotes={() => r.setPatchNotesOpen(true)}
          onOpenAiKeys={() => ai.openPanel('keys')}
          onOpenDialog={r.setDialog}
        />

        <main
          className="room-main"
          data-view={session.roomView}
          style={session.isLocked ? { filter: 'blur(12px)', pointerEvents: 'none', userSelect: 'none' } : undefined}
          inert={session.isLocked ? true : undefined}
          aria-hidden={session.isLocked}
        >
          <PageIntroBar
            roomView={session.roomView}
            currentGuildName={session.currentGuildName}
            pendingInvites={r.pendingInvites}
            onSwitchToRoom={session.switchToRoom}
            onSwitchToSchedule={() => session.setRoomView('schedule')}
          />

          {session.roomView === 'schedule' && (
            SCHEDULE_TEMPORARILY_DISABLED ? (
              <PulsePlanPromo />
            ) : (
              <ScheduleView guildId={session.currentGuildId} guildName={session.currentGuildName} userId={session.user?.id || ''} isAdmin={session.isGuildAdmin} guilds={session.guilds} onSelectGuild={session.selectGuild} />
            )
          )}

          <MusicRoomWorkspace r={r} />
          <AiAssistantDialog ai={ai} isVoiceConnected={session.isVoiceConnected} summoned={session.summoned} />
          <SessionBand
            summoned={session.summoned}
            currentGuildName={session.currentGuildName}
            currentVoiceChannelName={session.currentVoiceChannelName}
            isVoiceConnected={session.isVoiceConnected}
            stopVotes={stream.votes.stop}
            stopVotesReq={stream.votes.stopRequired}
            onSummon={() => { void controls.handleSummon() }}
            onStop={() => { void controls.handleStop() }}
          />
          <footer className="app-footer">
            <span>Music brings us together.</span>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => r.setDialog('contribution')}><Github size={13} className="mr-1" />Contribute &amp; Bugs</Button>
              <Button variant="ghost" size="sm" onClick={() => r.setDialog('help')}><CircleHelp size={13} className="mr-1" />Need a hand?</Button>
            </div>
          </footer>
        </main>
        <MusicRoomModals r={r} />
      </div>
    </TooltipProvider>
  )
}
