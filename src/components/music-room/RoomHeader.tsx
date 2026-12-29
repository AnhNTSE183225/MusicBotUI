import { memo } from "react";
import { Check, ChevronDown, Github, Headphones, Radio, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getLoginUrl, type DiscordUser, type GuildSession } from "@/lib/api";
import { CURRENT_VERSION, LATEST_PATCH } from "@/data/patchNotes";
import { getThemeLogo } from "@/components/themes/themeLogo";
import { IconControl } from "@/components/music-room/IconControl";
import {
  AccountMenu,
  CookieAlertButton,
  HeaderAiPoolButton,
  HeaderThemePicker,
  type HeaderThemeConfig,
} from "@/components/music-room/RoomHeaderControls";
import type { ThemeId } from "@/lib/theme";

interface HeaderSessionInfo {
  user: DiscordUser | null;
  isAuthLoaded: boolean;
  guilds: GuildSession[];
  currentGuildId: string | null;
  currentGuildName: string;
  currentVoiceChannelName: string;
  isVoiceConnected: boolean;
  isListenIn: boolean;
}

interface HeaderPoolInfo {
  unreadCount: number;
  activeKeysCount: number;
  totalKeysCount: number;
  cookieAlertState?: "expired" | "expiring_soon" | null;
}

interface HeaderActions {
  onSelectGuild: (id: string) => void;
  onOpenPatchNotes: () => void;
  onOpenAiKeys: () => void;
  onOpenDialog: (dialog: "connection" | "help" | "contribution") => void;
}

interface RoomHeaderProps {
  session: HeaderSessionInfo;
  pool: HeaderPoolInfo;
  themeConfig: HeaderThemeConfig;
  actions: HeaderActions;
}

function HeaderBrand({
  theme,
  unreadCount,
  onOpenPatchNotes,
}: {
  theme: ThemeId;
  unreadCount: number;
  onOpenPatchNotes: () => void;
}) {
  return (
    <div className="flex items-center gap-2 min-w-0">
      <a href="/" className="brand" aria-label="MusicBỏTúi Home">
        <span className="brand-logo-wrap">
          <img src={getThemeLogo(theme)} alt="MusicBỏTúi Logo" className="brand-logo-img" />
        </span>
        <span className="logo-text">
          <span className="music">Music</span>
          <span className="botui">BỏTúi</span>
        </span>
      </a>
      <button
        type="button"
        onClick={onOpenPatchNotes}
        className="patch-notes-pill"
        aria-label={`View release notes${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
        suppressHydrationWarning
      >
        <span className="patch-version">v{CURRENT_VERSION}</span>
        <span className="patch-sep">•</span>
        <span className="patch-highlight">{LATEST_PATCH.headline}</span>
        {unreadCount > 0 ? (
          <span
            className="patch-unread-badge"
            aria-label={`${unreadCount} unread updates`}
            suppressHydrationWarning
          >
            {unreadCount}
          </span>
        ) : (
          <span className="w-1.5 h-1.5 rounded-full bg-primary/80 shrink-0" />
        )}
      </button>
    </div>
  );
}

function HeaderRoomSelector({
  session,
  onSelectGuild,
}: {
  session: HeaderSessionInfo;
  onSelectGuild: (id: string) => void;
}) {
  let channelStatusLabel = "offline";
  if (session.isVoiceConnected) {
    channelStatusLabel = session.currentVoiceChannelName;
  } else if (session.isListenIn) {
    channelStatusLabel = "Not in voice";
  }

  return (
    <div className="header-room">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="server-select" disabled={session.guilds.length === 0}>
            <span className="server-symbol">
              <Headphones size={15} />
            </span>
            <span className="truncate">{session.currentGuildName}</span>
            <ChevronDown size={14} className="shrink-0" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" className="min-w-[200px]">
          <DropdownMenuLabel>Your servers</DropdownMenuLabel>
          {session.guilds.map((g) => (
            <DropdownMenuItem
              key={g.id}
              onClick={() => onSelectGuild(g.id)}
              className="flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Headphones size={14} className="shrink-0 text-muted-foreground" />
                <span className="truncate">{g.name}</span>
              </span>
              <span className="flex items-center gap-1 shrink-0">
                {g.channel_name && (
                  <span className="text-[10px] text-primary bg-primary/10 px-1.5 py-0.5 rounded-full font-medium">
                    🔊 {g.channel_name}
                  </span>
                )}
                {g.id === session.currentGuildId && (
                  <Check className="ml-1 text-primary shrink-0" size={13} />
                )}
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <span className="header-divider" />
      <span className={`header-channel${session.isListenIn ? " is-watching" : ""}`}>
        <Radio size={14} className="shrink-0" />
        <span className="truncate max-w-[120px]">{channelStatusLabel}</span>
      </span>
    </div>
  );
}

function HeaderAuthActions({ session, pool, themeConfig, actions }: RoomHeaderProps) {
  if (!session.isAuthLoaded) return null;
  if (!session.user) {
    return (
      <Button
        variant="secondary"
        size="sm"
        className="login-btn text-xs font-semibold"
        onClick={() => {
          window.location.href = getLoginUrl();
        }}
      >
        Login with Discord
      </Button>
    );
  }
  return (
    <>
      {!session.isVoiceConnected ? (
        <span
          className={`preview-tag ${session.isListenIn ? "is-watching" : "text-amber-400/90 border-amber-400/30"}`}
        >
          {session.isListenIn ? "Watching" : "Offline"}
        </span>
      ) : (
        <span className="preview-tag is-live">Live</span>
      )}
      <IconControl
        label={session.isVoiceConnected ? "Connection settings" : "Join voice to control"}
        onClick={() => actions.onOpenDialog("connection")}
        disabled={!session.isVoiceConnected}
      >
        <Settings2 />
      </IconControl>
      <AccountMenu
        user={session.user}
        activeKeysCount={pool.activeKeysCount}
        totalKeysCount={pool.totalKeysCount}
        theme={themeConfig.theme}
        themes={themeConfig.themes}
        canManageTheme={themeConfig.canManageTheme}
        onSelectTheme={themeConfig.onSelectTheme}
        onOpenPatchNotes={actions.onOpenPatchNotes}
        onOpenAiKeys={actions.onOpenAiKeys}
        onOpenDialog={actions.onOpenDialog}
      />
    </>
  );
}

export const RoomHeader = memo(function RoomHeader({
  session,
  pool,
  themeConfig,
  actions,
}: RoomHeaderProps) {
  return (
    <header className="app-header">
      <HeaderBrand
        theme={themeConfig.theme}
        unreadCount={pool.unreadCount}
        onOpenPatchNotes={actions.onOpenPatchNotes}
      />
      <HeaderRoomSelector session={session} onSelectGuild={actions.onSelectGuild} />
      <div className="header-actions">
        {pool.cookieAlertState && (
          <CookieAlertButton
            state={pool.cookieAlertState}
            onClick={() => actions.onOpenDialog("connection")}
          />
        )}
        <HeaderAiPoolButton
          activeKeysCount={pool.activeKeysCount}
          totalKeysCount={pool.totalKeysCount}
          onOpenAiKeys={actions.onOpenAiKeys}
        />
        <HeaderThemePicker themeConfig={themeConfig} />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Contribute or report a bug"
              onClick={() => actions.onOpenDialog("contribution")}
              className="text-muted-foreground hover:text-foreground"
            >
              <Github size={17} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Contribute / Report Bug</TooltipContent>
        </Tooltip>
        <HeaderAuthActions
          session={session}
          pool={pool}
          themeConfig={themeConfig}
          actions={actions}
        />
      </div>
    </header>
  );
});
