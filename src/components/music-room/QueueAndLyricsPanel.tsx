import type { RefObject } from "react";
import { AddSongBar, type AddTrackState } from "@/components/music-room/AddSongBar";
import {
  AutoQueueVibeBanner,
  PanelTabHeader,
  QueuePanelTabBar,
  type AiBannerState,
} from "@/components/music-room/PanelTabHeader";
import { QueueListSection, type QueueListSnapshot } from "@/components/music-room/QueueListSection";
import {
  LyricsView,
  type LyricsViewActions,
  type LyricsViewSyncState,
} from "@/components/music-room/LyricsView";
import { ThemeCardAccent, ThemeCornerAccent } from "@/components/themes/ThemeDecorations";
import type { ThemeId } from "@/lib/theme";
import type { DiscordUser } from "@/lib/api";

interface LyricsPanelState {
  sync: LyricsViewSyncState;
  actions: LyricsViewActions;
}

interface QueuePanelActions {
  onTabChange: (tab: "queue" | "lyrics") => void;
  onTogglePlay: () => void;
  onSkipTo: (index: number, queueId?: string) => void;
  onRemove: (index: number, queueId?: string) => void;
  onClearQueue: () => void;
  onPageChange: (page: number) => void;
}

interface QueueAndLyricsPanelProps {
  queuePanelRef: RefObject<HTMLDivElement | null>;
  user: DiscordUser | null;
  activeTab: "queue" | "lyrics";
  isVoiceConnected: boolean;
  theme: ThemeId;
  summoned: boolean;
  queueData: QueueListSnapshot;
  addTrack: AddTrackState;
  aiBanner: AiBannerState;
  lyricsState: LyricsPanelState;
  actions: QueuePanelActions;
}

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
    <section
      ref={queuePanelRef}
      className="queue-panel glass-surface relative"
      aria-label="Track queue and lyrics"
    >
      <ThemeCardAccent theme={theme} drips={["18%", "76%"]} />
      <ThemeCornerAccent theme={theme} />
      <PanelTabHeader
        queueLength={queueData.queue.length}
        activeTab={activeTab}
        isVoiceConnected={isVoiceConnected}
        summoned={summoned}
        aiBanner={aiBanner}
        userOffset={lyricsState.sync.userOffset}
        onClearQueue={actions.onClearQueue}
        onRefreshLyrics={lyricsState.actions.onRefresh}
        onResetOffset={lyricsState.actions.onResetOffset}
      />
      <QueuePanelTabBar
        activeTab={activeTab}
        queueData={queueData}
        lyrics={lyricsState.sync.lyrics}
        lyricsLoading={lyricsState.sync.lyricsLoading}
        onRefreshLyrics={lyricsState.actions.onRefresh}
        onTabChange={actions.onTabChange}
      />
      <AutoQueueVibeBanner aiBanner={aiBanner} />
      {activeTab === "queue" && (
        <AddSongBar addTrack={addTrack} isVoiceConnected={isVoiceConnected} />
      )}
      {activeTab === "queue" ? (
        <QueueListSection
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
          stopped={queueData.stopped}
          current={queueData.current}
          readOnly={!isVoiceConnected}
          sync={lyricsState.sync}
          actions={lyricsState.actions}
        />
      )}
    </section>
  );
}
