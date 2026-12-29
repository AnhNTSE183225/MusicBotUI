import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CircleHelp, Github, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { optimizeSmallThumbnailUrl } from "@/lib/youtube";
import {
  buildAmbientGradient,
  getCachedAmbientPalette,
  sampleAmbientPalette,
  type AmbientPalette,
} from "@/lib/ambientColor";
import { PlaylistModal } from "@/components/PlaylistModal";
import { PatchNotesModal } from "@/components/PatchNotesModal";
import { RoomHeader } from "@/components/music-room/RoomHeader";
import { PlayerPanel } from "@/components/music-room/PlayerPanel";
import { QueueAndLyricsPanel } from "@/components/music-room/QueueAndLyricsPanel";
import { AiAssistantDialog } from "@/components/music-room/AiAssistantDialog";
import {
  AuthGateOverlay,
  DragDropOverlay,
  ListenInBanner,
  RoomInfoDialog,
  SessionBand,
} from "@/components/music-room/RoomOverlays";
import {
  ThemeBackdrop,
  ThemeFooterMark,
  ThemeHeaderDivider,
  ThemeIntroBanner,
} from "@/components/themes/ThemeDecorations";
import { useTheme, type ThemeId } from "@/lib/theme";
import { useMusicRoomController, type MusicRoomController } from "@/hooks/useMusicRoomController";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MusicBỏTúi — Your shared listening room" },
      {
        name: "description",
        content:
          "Your Discord listening room. An artwork-first MusicBỏTúi player with playback controls and a shared queue.",
      },
      { property: "og:title", content: "MusicBỏTúi — Your shared listening room" },
      {
        property: "og:description",
        content: "A beautiful space for the music you share on Discord with MusicBỏTúi.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MusicRoom,
});

function PageIntroBar({ theme }: { theme: ThemeId }) {
  return (
    <div className="page-intro">
      <div>
        <div className="eyebrow">GOOD MUSIC. BETTER COMPANY.</div>
        <h1>
          Your listening room<span className="heading-dot">.</span>
        </h1>
      </div>
      <ThemeIntroBanner theme={theme} variant="room" />
    </div>
  );
}

function MusicRoomWorkspace({ r, theme }: { r: MusicRoomController; theme: ThemeId }) {
  const { session, ai, stream, lyricsState, controls } = r;
  return (
    <div className="music-layout">
      <PlayerPanel
        displayCurrent={r.displayCurrent}
        room={{
          user: session.user,
          guildName: session.currentGuildName,
          isGuildAdmin: session.isGuildAdmin,
          isVoiceConnected: session.isVoiceConnected,
          theme,
          activeTab: r.activeTab,
        }}
        playback={{
          status: stream.playbackStatus,
          playing: stream.playing,
          stopped: stream.stopped,
          loop: stream.loop,
          volume: stream.volume,
          position: stream.position,
          getExactPosition: stream.getExactPosition,
          subscribePosition: stream.subscribePosition,
          votes: stream.votes,
        }}
        actions={{
          onLoop: () => {
            void controls.handleLoop();
          },
          onTogglePlay: () => {
            void controls.handleTogglePlay();
          },
          onSkip: () => {
            void controls.handleSkip();
          },
          onToggleLyrics: r.toggleLyrics,
          onVolumeChange: (v) => {
            void controls.handleVolume(v);
          },
          onShowTrackDetails: () =>
            r.setNotice(`${r.displayCurrent.title} · ${r.displayCurrent.artist}`),
        }}
      />

      <QueueAndLyricsPanel
        queuePanelRef={r.queuePanelRef}
        user={session.user}
        activeTab={r.activeTab}
        isVoiceConnected={session.isVoiceConnected}
        theme={theme}
        summoned={session.summoned}
        queueData={{
          queue: stream.queue,
          paginatedQueue: r.paginatedQueue,
          current: stream.current,
          queueIndex: stream.queueIndex,
          status: stream.playbackStatus,
          playing: stream.playing,
          stopped: stream.stopped,
          totalSeconds: r.totalSeconds,
          validCurrentPage: r.validCurrentPage,
          totalPages: r.totalPages,
        }}
        addTrack={{
          query: controls.query,
          processingCount: r.processingCount,
          activeTrackError: r.activeTrackError,
          onQueryChange: controls.setQuery,
          onSubmitAddSong: (e) => {
            controls.handleAddSong(e);
          },
          onOpenPlaylistModal: (url) => {
            r.setPlaylistModalInitialUrl(url);
            r.setPlaylistModalOpen(true);
          },
          onDismissTrackError: r.dismissTrackError,
        }}
        aiBanner={{
          aiConfig: ai.aiConfig,
          aiAutoEnabled: ai.aiAutoEnabled,
          displayPrompt: r.autoQueueDisplayPrompt,
          authorName: r.autoQueueAuthorName,
          authorAvatar: r.autoQueueAuthorAvatar,
          onOpenAiTab: (tab) => ai.openPanel(tab),
          onToggleAutoQueue: r.toggleAutoQueue,
        }}
        lyricsState={{
          sync: {
            lyrics: lyricsState.lyrics,
            lyricsLoading: lyricsState.lyricsLoading,
            userOffset: lyricsState.userOffset,
            effectiveTime: lyricsState.effectiveTime,
            activeLineIndex: lyricsState.activeLineIndex,
            activeLineRef: lyricsState.activeLineRef,
            lyricsContainerRef: lyricsState.lyricsContainerRef,
          },
          actions: {
            onRefresh: () => {
              void lyricsState.fetchLyrics(false);
            },
            onScroll: lyricsState.handleLyricsScroll,
            onSyncToLine: lyricsState.handleSyncToLine,
            onAdjustOffset: lyricsState.adjustOffset,
            onResetOffset: lyricsState.resetOffset,
          },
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
  );
}

function MusicRoomModals({ r, theme }: { r: MusicRoomController; theme: ThemeId }) {
  const { session } = r;
  return (
    <>
      {session.isSignedOut && <AuthGateOverlay theme={theme} />}
      {r.notice && (
        <div className="notice" role="status">
          {r.notice}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Dismiss notification"
            onClick={() => r.setNotice("")}
          >
            <X />
          </Button>
        </div>
      )}
      <RoomInfoDialog
        dialog={r.dialog}
        isVoiceConnected={session.isVoiceConnected}
        theme={theme}
        youtubeCookies={r.youtubeCookies}
        onChangeDialog={r.setDialog}
      />
      {r.isDraggingOver && <DragDropOverlay />}
      <PlaylistModal
        open={r.playlistModalOpen}
        onOpenChange={r.setPlaylistModalOpen}
        currentGuildId={session.currentGuildId}
        isVoiceConnected={session.isVoiceConnected}
        theme={theme}
        initialUrl={r.playlistModalInitialUrl}
        onSuccess={(count, title) => {
          r.setNotice(`Added ${count} song(s) from "${title}" to queue`);
          r.setPlaylistModalInitialUrl("");
        }}
        onError={(msg) => r.setNotice(msg)}
      />
      <PatchNotesModal open={r.patchNotesOpen} onOpenChange={r.setPatchNotesOpen} theme={theme} />
    </>
  );
}

function MusicRoomFooter({
  theme,
  onOpenDialog,
}: {
  theme: ThemeId;
  onOpenDialog: (dialog: "contribution" | "help") => void;
}) {
  return (
    <footer className="app-footer">
      <span className="flex items-center gap-2">
        <ThemeFooterMark theme={theme} />
        <span>Music brings us together.</span>
      </span>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => onOpenDialog("contribution")}>
          <Github size={13} className="mr-1" />
          Contribute &amp; Bugs
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onOpenDialog("help")}>
          <CircleHelp size={13} className="mr-1" />
          Need a hand?
        </Button>
      </div>
    </footer>
  );
}

function resolveRoomDisplayMeta(r: MusicRoomController) {
  const cookieState = r.youtubeCookies.isAdmin ? r.youtubeCookies.status?.state : null;
  const cookieAlertState: "expired" | "expiring_soon" | null =
    cookieState === "expired" || cookieState === "expiring_soon" ? cookieState : null;
  return {
    cookieAlertState,
    effectiveBotChannel: r.stream.botChannelName || r.session.currentBotChannelName,
    effectiveListenerCount:
      r.stream.listenerCount > 0 ? r.stream.listenerCount : r.session.currentListenerCount,
  };
}

function MusicRoom() {
  const r = useMusicRoomController();
  const { session, ai, stream, controls } = r;
  const { theme, setTheme, themes, canManageTheme } = useTheme({
    canManageTheme: session.isGlobalAdmin,
    enablePublicStream: session.isAuthLoaded && (!session.user || !session.currentGuildId),
    onError: r.setNotice,
  });
  const ambientSrc = optimizeSmallThumbnailUrl(r.displayCurrent.image);
  const [ambientPalette, setAmbientPalette] = useState<AmbientPalette>(() =>
    getCachedAmbientPalette(ambientSrc),
  );

  useEffect(() => sampleAmbientPalette(ambientSrc, setAmbientPalette), [ambientSrc]);

  const meta = resolveRoomDisplayMeta(r);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="music-app">
        <div
          className="ambient-art"
          aria-hidden="true"
          style={{ backgroundImage: buildAmbientGradient(ambientPalette, theme) }}
        />
        <div className="ambient-shade" aria-hidden="true" />
        {!session.isLocked && <ThemeBackdrop theme={theme} intensity="room" />}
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
            cookieAlertState: meta.cookieAlertState,
          }}
          themeConfig={{ theme, themes, canManageTheme, onSelectTheme: setTheme }}
          actions={{
            onSelectGuild: session.selectGuild,
            onOpenPatchNotes: () => r.setPatchNotesOpen(true),
            onOpenAiKeys: () => ai.openPanel("keys"),
            onOpenDialog: r.setDialog,
          }}
        />
        {!session.isLocked && <ThemeHeaderDivider theme={theme} />}

        <main
          className={`room-main${session.isListenIn ? " is-listen-in" : ""}`}
          style={
            session.isLocked
              ? { opacity: 0.25, pointerEvents: "none", userSelect: "none" }
              : undefined
          }
          inert={session.isLocked ? true : undefined}
          aria-hidden={session.isLocked}
        >
          {session.isListenIn && session.user && (
            <ListenInBanner
              user={session.user}
              currentGuild={session.currentGuild}
              isCheckingVoice={session.isCheckingVoice}
              theme={theme}
              onRefreshVoice={() => {
                void session.refreshVoiceStatus(true);
              }}
            />
          )}
          <PageIntroBar theme={theme} />
          <MusicRoomWorkspace r={r} theme={theme} />
          <AiAssistantDialog
            ai={ai}
            isVoiceConnected={session.isVoiceConnected}
            theme={theme}
            summoned={session.summoned}
          />
          <SessionBand
            summoned={session.summoned}
            currentGuildName={session.currentGuildName}
            currentVoiceChannelName={session.currentVoiceChannelName}
            botChannelName={meta.effectiveBotChannel}
            listenerCount={meta.effectiveListenerCount}
            listeners={stream.listeners}
            isVoiceConnected={session.isVoiceConnected}
            isListenIn={session.isListenIn}
            theme={theme}
            stopVotes={stream.votes.stop}
            stopVotesReq={stream.votes.stopRequired}
            onSummon={() => {
              void controls.handleSummon();
            }}
            onStop={() => {
              void controls.handleStop();
            }}
          />
          <MusicRoomFooter theme={theme} onOpenDialog={r.setDialog} />
        </main>
        <MusicRoomModals r={r} theme={theme} />
      </div>
    </TooltipProvider>
  );
}
