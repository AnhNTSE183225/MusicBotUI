import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { CircleHelp, Github, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'
import { optimizeSmallThumbnailUrl, optimizeThumbnailUrl } from '@/lib/youtube'
import { buildAmbientGradient, getCachedAmbientPalette, sampleAmbientPalette, type AmbientPalette } from '@/lib/ambientColor'
import { PlaylistModal } from '@/components/PlaylistModal'
import { PatchNotesModal } from '@/components/PatchNotesModal'
import { RoomHeader } from '@/components/music-room/RoomHeader'
import { PlayerPanel } from '@/components/music-room/PlayerPanel'
import { QueueAndLyricsPanel } from '@/components/music-room/QueueAndLyricsPanel'
import { AiAssistantDialog } from '@/components/music-room/AiAssistantDialog'
import {
  AuthGateOverlay,
  DragDropOverlay,
  ListenInBanner,
  RoomInfoDialog,
  SessionBand,
} from '@/components/music-room/RoomOverlays'
import {
  FallingSnow,
  SnowmanFooter,
  StringLightsGarland,
} from '@/components/themes/ChristmasDecorations'
import { useTheme } from '@/lib/theme'
import {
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

function PageIntroBar() {
  return (
    <div className="page-intro">
      <div>
        <div className="eyebrow">GOOD MUSIC. BETTER COMPANY.</div>
        <h1>Your listening room<span className="heading-dot">.</span></h1>
      </div>
    </div>
  )
}

function MusicRoomWorkspace({ r, isChristmas }: { r: MusicRoomController; isChristmas: boolean }) {
  const { session, ai, stream, lyricsState, controls } = r
  return (
    <div className="music-layout">
      <PlayerPanel
        displayCurrent={r.displayCurrent}
        room={{ user: session.user, guildName: session.currentGuildName, isGuildAdmin: session.isGuildAdmin, isVoiceConnected: session.isVoiceConnected, isChristmas, activeTab: r.activeTab }}
        playback={{ status: stream.playbackStatus, playing: stream.playing, stopped: stream.stopped, loop: stream.loop, volume: stream.volume, position: stream.position, getExactPosition: stream.getExactPosition, subscribePosition: stream.subscribePosition, votes: stream.votes }}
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
        isChristmas={isChristmas}
        summoned={session.summoned}
        queueData={{
          queue: stream.queue, paginatedQueue: r.paginatedQueue, current: stream.current,
          queueIndex: stream.queueIndex, status: stream.playbackStatus, playing: stream.playing, stopped: stream.stopped,
          totalSeconds: r.totalSeconds, validCurrentPage: r.validCurrentPage, totalPages: r.totalPages,
        }}
        addTrack={{
          query: controls.query, processingCount: r.processingCount,
          activeTrackError: r.activeTrackError, onQueryChange: controls.setQuery,
          onSubmitAddSong: (e) => { controls.handleAddSong(e) },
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
          onTogglePlay: r.onTogglePlaySync,
          onSkipTo: r.onSkipToSync,
          onRemove: r.onRemoveSync,
          onClearQueue: r.onClearQueueSync,
          onPageChange: (page) => r.setPageOverride({ queueIndex: stream.queueIndex, page }),
        }}
      />
    </div>
  )
}

function MusicRoomModals({ r, isChristmas }: { r: MusicRoomController; isChristmas: boolean }) {
  const { session } = r
  return (
    <>
      {session.isSignedOut && <AuthGateOverlay isChristmas={isChristmas} />}
      {r.notice && (
        <div className="notice" role="status">
          {r.notice}
          <Button variant="ghost" size="icon" aria-label="Dismiss notification" onClick={() => r.setNotice('')}><X /></Button>
        </div>
      )}
      <RoomInfoDialog
        dialog={r.dialog}
        isVoiceConnected={session.isVoiceConnected}
        isChristmas={isChristmas}
        youtubeCookies={r.youtubeCookies}
        onChangeDialog={r.setDialog}
      />
      {r.isDraggingOver && <DragDropOverlay />}
      <PlaylistModal
        open={r.playlistModalOpen}
        onOpenChange={r.setPlaylistModalOpen}
        currentGuildId={session.currentGuildId}
        isVoiceConnected={session.isVoiceConnected}
        isChristmas={isChristmas}
        initialUrl={r.playlistModalInitialUrl}
        onSuccess={(count, title) => { r.setNotice(`Added ${count} song(s) from "${title}" to queue`); r.setPlaylistModalInitialUrl('') }}
        onError={(msg) => r.setNotice(msg)}
      />
      <PatchNotesModal open={r.patchNotesOpen} onOpenChange={r.setPatchNotesOpen} isChristmas={isChristmas} />
    </>
  )
}

function MusicRoom() {
  const r = useMusicRoomController()
  const { session, ai, stream, controls } = r
  const { theme, setTheme, isChristmas, themes } = useTheme()
  const ambientSrc = optimizeSmallThumbnailUrl(r.displayCurrent.image)
  const [ambientPalette, setAmbientPalette] = useState<AmbientPalette>(() => getCachedAmbientPalette(ambientSrc))

  useEffect(() => {
    return sampleAmbientPalette(ambientSrc, setAmbientPalette)
  }, [ambientSrc])

  const cookieState = r.youtubeCookies.isAdmin ? r.youtubeCookies.status?.state : null
  const cookieAlertState = cookieState === 'expired' || cookieState === 'expiring_soon' ? cookieState : null
  const effectiveBotChannel = stream.botChannelName || session.currentBotChannelName
  const effectiveListenerCount = stream.listenerCount > 0 ? stream.listenerCount : session.currentListenerCount

  return (
    <TooltipProvider delayDuration={200}>
      <div className="music-app">
        <div
          className="ambient-art"
          aria-hidden="true"
          style={{ backgroundImage: buildAmbientGradient(ambientPalette, isChristmas) }}
        />
        <div className="ambient-shade" aria-hidden="true" />
        {isChristmas && !session.isSignedOut && <FallingSnow />}
        <RoomHeader
          session={{
            user: session.user,
            isAuthLoaded: session.isAuthLoaded,
            guilds: session.guilds,
            currentGuildId: session.currentGuildId,
            currentGuildName: session.currentGuildName,
            currentVoiceChannelName: session.currentVoiceChannelName,
            isVoiceConnected: session.isVoiceConnected,
            isListenIn: session.isListenIn,
          }}
          pool={{
            unreadCount: r.unreadCount,
            activeKeysCount: ai.activeKeysCount,
            totalKeysCount: ai.totalKeysCount,
            cookieAlertState,
          }}
          themeConfig={{ theme, themes, onSelectTheme: setTheme }}
          actions={{
            onSelectGuild: session.selectGuild,
            onOpenPatchNotes: () => r.setPatchNotesOpen(true),
            onOpenAiKeys: () => ai.openPanel('keys'),
            onOpenDialog: r.setDialog,
          }}
        />
        {isChristmas && !session.isSignedOut && <StringLightsGarland />}

        <main
          className={`room-main${session.isListenIn ? ' is-listen-in' : ''}`}
          style={session.isLocked ? { opacity: 0.25, pointerEvents: 'none', userSelect: 'none' } : undefined}
          inert={session.isLocked ? true : undefined}
          aria-hidden={session.isLocked}
        >
          {session.isListenIn && session.user && (
            <ListenInBanner
              user={session.user}
              currentGuild={session.currentGuild}
              isCheckingVoice={session.isCheckingVoice}
              isChristmas={isChristmas}
              onRefreshVoice={() => { void session.refreshVoiceStatus(true) }}
            />
          )}
          <PageIntroBar />

          <MusicRoomWorkspace r={r} isChristmas={isChristmas} />
          <AiAssistantDialog ai={ai} isVoiceConnected={session.isVoiceConnected} isChristmas={isChristmas} summoned={session.summoned} />
          <SessionBand
            summoned={session.summoned}
            currentGuildName={session.currentGuildName}
            currentVoiceChannelName={session.currentVoiceChannelName}
            botChannelName={effectiveBotChannel}
            listenerCount={effectiveListenerCount}
            listeners={stream.listeners}
            isVoiceConnected={session.isVoiceConnected}
            isListenIn={session.isListenIn}
            isChristmas={isChristmas}
            stopVotes={stream.votes.stop}
            stopVotesReq={stream.votes.stopRequired}
            onSummon={() => { void controls.handleSummon() }}
            onStop={() => { void controls.handleStop() }}
          />
          <footer className="app-footer">
            <span className="flex items-center gap-2">
              {isChristmas && <SnowmanFooter />}
              <span>Music brings us together.</span>
            </span>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => r.setDialog('contribution')}><Github size={13} className="mr-1" />Contribute &amp; Bugs</Button>
              <Button variant="ghost" size="sm" onClick={() => r.setDialog('help')}><CircleHelp size={13} className="mr-1" />Need a hand?</Button>
            </div>
          </footer>
        </main>
        <MusicRoomModals r={r} isChristmas={isChristmas} />
      </div>
    </TooltipProvider>
  )
}
