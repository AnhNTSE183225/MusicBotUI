import {
  AudioLines,
  ListMusic,
  MoreHorizontal,
  Radio,
  RefreshCw,
  Settings2,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { MarqueeText } from "@/components/MarqueeText";
import type { QueueListSnapshot } from "@/components/music-room/QueueListSection";
import type { AIAutoQueueConfig } from "@/lib/api";
import type { LyricsData } from "@/types/music";

export interface AiBannerState {
  aiConfig: AIAutoQueueConfig | null;
  aiAutoEnabled: boolean;
  displayPrompt: string;
  authorName: string;
  authorAvatar: string | null;
  onOpenAiTab: (tab: "search" | "autoqueue") => void;
  onToggleAutoQueue: () => void;
}

function getHeadingTooltips(isVoiceConnected: boolean, summoned: boolean, aiBanner: AiBannerState) {
  if (!isVoiceConnected) {
    const lock = "Join voice to control";
    return { autoFill: lock, search: lock, settings: lock, menu: lock };
  }
  let autoFill = "Turn on AI Auto-fill";
  if (!summoned) {
    autoFill = "Summon bot to voice before enabling Auto-fill";
  } else if (aiBanner.aiAutoEnabled) {
    autoFill = `Auto-fill is ON ("${aiBanner.aiConfig?.prompt || "Active"}") — click to turn off`;
  }
  const settings = aiBanner.aiConfig?.prompt
    ? `Current Auto-fill vibe: "${aiBanner.aiConfig.prompt}" (Click to edit rules)`
    : "Auto-fill Rules & Settings";
  return {
    autoFill,
    search: "Describe a vibe to search & preview AI song suggestions",
    settings,
    menu: undefined,
  };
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
  activeTab: "queue" | "lyrics";
  isVoiceConnected: boolean;
  userOffset: number;
  menuTitle?: string | undefined;
  onClearQueue: () => void;
  onRefreshLyrics: () => void;
  onResetOffset: () => void;
}) {
  const disableTrigger = !isVoiceConnected && activeTab === "queue";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={menuTitle || "Panel options"}
          disabled={disableTrigger}
          title={disableTrigger ? menuTitle : undefined}
          className="queue-options-btn"
        >
          <MoreHorizontal size={18} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {activeTab === "queue" ? (
          <DropdownMenuItem disabled={!isVoiceConnected} onClick={onClearQueue}>
            <Trash2 />
            Clear queue
          </DropdownMenuItem>
        ) : (
          <>
            <DropdownMenuItem onClick={onRefreshLyrics}>
              <RefreshCw />
              Refresh lyrics
            </DropdownMenuItem>
            {userOffset !== 0 && (
              <DropdownMenuItem disabled={!isVoiceConnected} onClick={onResetOffset}>
                Reset sync offset
              </DropdownMenuItem>
            )}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function PanelTabHeader({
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
  queueLength: number;
  activeTab: "queue" | "lyrics";
  isVoiceConnected: boolean;
  summoned: boolean;
  aiBanner: AiBannerState;
  userOffset: number;
  onClearQueue: () => void;
  onRefreshLyrics: () => void;
  onResetOffset: () => void;
}) {
  const tips = getHeadingTooltips(isVoiceConnected, summoned, aiBanner);
  const autoIndicator = aiBanner.aiAutoEnabled ? "ON" : "OFF";

  return (
    <div className="queue-heading">
      <div>
        <h2>
          Up next <span className="queue-count">{queueLength}</span>
          {aiBanner.aiConfig?.enabled && (
            <span className="ai-active-badge" title="AI Auto-Queue is active">
              <Sparkles size={11} /> AI
            </span>
          )}
        </h2>
        <p>Your shared soundtrack.</p>
      </div>
      <div className="flex items-center gap-1">
        <div className="flex items-center gap-1.5">
          <button
            id="ai-search-preview-btn"
            aria-label="AI Search & Preview"
            onClick={() => aiBanner.onOpenAiTab("search")}
            disabled={!isVoiceConnected}
            className="ai-search-preview-btn"
            title={tips.search}
          >
            <Sparkles size={13} className="ai-search-sparkle text-primary" />
            <span>AI Search</span>
          </button>
          <div className="ai-outside-control">
            <button
              id="ai-auto-toggle-outside"
              role="switch"
              aria-checked={aiBanner.aiAutoEnabled}
              onClick={aiBanner.onToggleAutoQueue}
              disabled={!isVoiceConnected || !summoned}
              className={`ai-outside-switch ${aiBanner.aiAutoEnabled ? "is-active" : ""}`}
              title={tips.autoFill}
            >
              <Radio size={12} className={aiBanner.aiAutoEnabled ? "text-primary" : ""} />
              <span className="ai-outside-label">Auto-fill</span>
              <span className={`ai-outside-indicator ${aiBanner.aiAutoEnabled ? "on" : "off"}`}>
                {autoIndicator}
              </span>
            </button>
            <button
              id="ai-autoqueue-btn"
              aria-label="AI Auto-Queue"
              onClick={() => aiBanner.onOpenAiTab("autoqueue")}
              disabled={!isVoiceConnected}
              className={`ai-outside-settings-btn ${aiBanner.aiConfig?.enabled ? "text-primary" : ""}`}
              title={tips.settings}
            >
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
  );
}

export function QueuePanelTabBar({
  activeTab,
  queueData,
  lyrics,
  lyricsLoading,
  onRefreshLyrics,
  onTabChange,
}: {
  activeTab: "queue" | "lyrics";
  queueData: QueueListSnapshot;
  lyrics: LyricsData | null;
  lyricsLoading: boolean;
  onRefreshLyrics: () => void;
  onTabChange: (tab: "queue" | "lyrics") => void;
}) {
  const providerLabel = lyrics?.provider
    ? `${lyrics.provider.toUpperCase()} ${lyrics.type === "syllable" ? "• SYLLABLE" : "• SYNCED"}`
    : "";

  return (
    <div className="queue-tabs">
      <div className="tab-pill-group">
        <Button
          variant="ghost"
          className={`queue-tab ${activeTab === "queue" ? "active-tab" : ""}`}
          onClick={() => onTabChange("queue")}
        >
          <ListMusic size={14} className="mr-1.5" />
          Queue
          <span className="tab-badge">{queueData.queue.length}</span>
        </Button>
        <Button
          variant="ghost"
          className={`queue-tab ${activeTab === "lyrics" ? "active-tab" : ""}`}
          onClick={() => onTabChange("lyrics")}
        >
          <AudioLines size={14} className="mr-1.5" />
          Lyrics
          {lyrics && <span className="tab-indicator-dot" title="Lyrics synced" />}
        </Button>
      </div>
      {activeTab === "queue" ? (
        <span>{`${Math.round(queueData.totalSeconds / 60)} min`}</span>
      ) : (
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">{providerLabel}</span>
          {!queueData.stopped && queueData.current && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Refresh lyrics"
                  className="h-6 w-6 text-muted-foreground hover:text-foreground"
                  onClick={onRefreshLyrics}
                  disabled={lyricsLoading}
                >
                  <RefreshCw size={12} className={lyricsLoading ? "animate-spin" : ""} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Refresh lyrics</TooltipContent>
            </Tooltip>
          )}
        </div>
      )}
    </div>
  );
}

export function AutoQueueVibeBanner({ aiBanner }: { aiBanner: AiBannerState }) {
  if (!aiBanner.displayPrompt) return null;
  return (
    <div
      className="autoqueue-vibe-banner"
      onClick={() => aiBanner.onOpenAiTab("autoqueue")}
      role="button"
      tabIndex={0}
      title="Click to view or edit Auto-fill rules & vibe"
    >
      <div className="autoqueue-vibe-label">
        <Radio
          size={11}
          className={aiBanner.aiAutoEnabled ? "text-primary" : "text-muted-foreground"}
        />
        <span>Auto-queue:</span>
      </div>
      <div className="autoqueue-vibe-prompt-wrap">
        <MarqueeText
          text={aiBanner.displayPrompt}
          speed={22}
          className="autoqueue-prompt-marquee"
          contentClassName="text-[12px] font-medium text-foreground"
        />
      </div>
      <div className="autoqueue-vibe-author">
        <span className="autoqueue-vibe-sep">set by</span>
        {aiBanner.authorAvatar ? (
          <img src={aiBanner.authorAvatar} alt="" className="autoqueue-author-avatar" />
        ) : (
          <div className="autoqueue-author-fallback">
            <User size={10} />
          </div>
        )}
        <span className="autoqueue-author-name">{aiBanner.authorName}</span>
      </div>
    </div>
  );
}
