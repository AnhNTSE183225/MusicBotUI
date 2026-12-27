import { memo } from 'react'
import { Check, ChevronDown, Cookie, FileText, Github, Headphones, Palette, Radio, Settings2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { getLoginUrl, type DiscordUser, type GuildSession } from '@/lib/api'
import { CURRENT_VERSION, LATEST_PATCH } from '@/data/patchNotes'
import { getThemeLogo } from '@/components/themes/ThemeDecorations'
import { IconControl } from '@/components/music-room/IconControl'
import type { ThemeId, ThemeMeta } from '@/lib/theme'

interface HeaderSessionInfo {
  user: DiscordUser | null
  isAuthLoaded: boolean
  guilds: GuildSession[]
  currentGuildId: string | null
  currentGuildName: string
  currentVoiceChannelName: string
  isVoiceConnected: boolean
  isListenIn: boolean
}

interface HeaderPoolInfo {
  unreadCount: number
  activeKeysCount: number
  totalKeysCount: number
  cookieAlertState?: 'expired' | 'expiring_soon' | null
}

interface HeaderThemeConfig {
  theme: ThemeId
  themes: readonly ThemeMeta[]
  onSelectTheme: (theme: ThemeId) => void
}

interface HeaderActions {
  onSelectGuild: (id: string) => void
  onOpenPatchNotes: () => void
  onOpenAiKeys: () => void
  onOpenDialog: (dialog: 'connection' | 'help' | 'contribution') => void
}

interface RoomHeaderProps {
  session: HeaderSessionInfo
  pool: HeaderPoolInfo
  themeConfig: HeaderThemeConfig
  actions: HeaderActions
}

function CookieAlertButton({
  state,
  onClick,
}: {
  state: 'expired' | 'expiring_soon'
  onClick: () => void
}) {
  const isExpired = state === 'expired'
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={isExpired ? 'YouTube cookies expired' : 'YouTube cookies expiring soon'}
          onClick={onClick}
          className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border transition-colors ${
            isExpired
              ? 'bg-rose-500/15 text-rose-300 border-rose-500/35 hover:bg-rose-500/25'
              : 'bg-amber-500/15 text-amber-300 border-amber-500/35 hover:bg-amber-500/25'
          }`}
        >
          <Cookie size={13} />
          <span className="ai-pool-label">{isExpired ? 'YT Cookies Expired' : 'YT Cookies Expiring'}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {isExpired
          ? 'YouTube cookies expired or triggered bot-check. Click to refresh.'
          : 'YouTube cookies expire within 7 days. Click to refresh.'}
      </TooltipContent>
    </Tooltip>
  )
}

function AccountMenu({
  user,
  activeKeysCount,
  totalKeysCount,
  theme,
  themes,
  onSelectTheme,
  onOpenPatchNotes,
  onOpenAiKeys,
  onOpenDialog,
}: {
  user: DiscordUser
  activeKeysCount: number
  totalKeysCount: number
  theme: ThemeId
  themes: readonly ThemeMeta[]
  onSelectTheme: (theme: ThemeId) => void
  onOpenPatchNotes: () => void
  onOpenAiKeys: () => void
  onOpenDialog: (dialog: 'connection' | 'help' | 'contribution') => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="user-avatar p-0 overflow-hidden" aria-label="Account menu">
          {user.avatar ? (
            <img src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`} alt="" className="w-full h-full object-cover rounded-full" />
          ) : (
            user.username.charAt(0).toUpperCase()
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Account · {user.username}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-[11px] text-muted-foreground flex items-center gap-1.5 py-1">
          <Palette size={12} /> Theme
        </DropdownMenuLabel>
        {themes.map((t) => (
          <DropdownMenuItem key={t.id} onClick={() => onSelectTheme(t.id)} className="flex items-center justify-between cursor-pointer">
            <span>{t.label}</span>
            {t.id === theme && <Check size={13} className="text-primary" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onOpenDialog('connection')}>
          <Settings2 size={14} className="mr-1.5" /> Connection Settings
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onOpenAiKeys}>
          <Sparkles size={14} className="mr-1.5" /> Community AI Pool ({activeKeysCount}/{totalKeysCount})
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onOpenPatchNotes}>
          <FileText size={14} className="mr-1.5" /> Release Notes (v{CURRENT_VERSION})
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onOpenDialog('contribution')}>
          <Github size={14} className="mr-1.5" /> Contribute / Report Bug
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => { localStorage.removeItem('auth_token'); window.location.reload() }}>
          Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export const RoomHeader = memo(function RoomHeader({
  session,
  pool,
  themeConfig,
  actions,
}: RoomHeaderProps) {
  const { user, isAuthLoaded, guilds, currentGuildId, currentGuildName, currentVoiceChannelName, isVoiceConnected, isListenIn } = session
  const { unreadCount, activeKeysCount, totalKeysCount, cookieAlertState } = pool
  const { theme, themes, onSelectTheme } = themeConfig
  const { onSelectGuild, onOpenPatchNotes, onOpenAiKeys, onOpenDialog } = actions
  const activeThemeLabel = themes.find((t) => t.id === theme)?.label ?? 'Theme'
  let channelStatusLabel = 'offline'
  if (isVoiceConnected) {
    channelStatusLabel = currentVoiceChannelName
  } else if (isListenIn) {
    channelStatusLabel = 'Not in voice'
  }
  return (
    <header className="app-header">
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
          aria-label={`View release notes${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
          suppressHydrationWarning
        >
          <span className="patch-version">v{CURRENT_VERSION}</span>
          <span className="patch-sep">•</span>
          <span className="patch-highlight">{LATEST_PATCH.headline}</span>
          {unreadCount > 0 ? (
            <span className="patch-unread-badge" aria-label={`${unreadCount} unread updates`} suppressHydrationWarning>
              {unreadCount}
            </span>
          ) : (
            <span className="w-1.5 h-1.5 rounded-full bg-primary/80 shrink-0" />
          )}
        </button>
      </div>

      <div className="header-room">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="server-select" disabled={guilds.length === 0}>
              <span className="server-symbol"><Headphones size={15} /></span>
              <span className="truncate">{currentGuildName}</span>
              <ChevronDown size={14} className="shrink-0" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="center" className="min-w-[200px]">
            <DropdownMenuLabel>Your servers</DropdownMenuLabel>
            {guilds.map((g) => (
              <DropdownMenuItem key={g.id} onClick={() => onSelectGuild(g.id)} className="flex items-center justify-between gap-2 cursor-pointer">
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
                  {g.id === currentGuildId && <Check className="ml-1 text-primary shrink-0" size={13} />}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <span className="header-divider" />
        <span className={`header-channel${isListenIn ? ' is-watching' : ''}`}>
          <Radio size={14} className="shrink-0" />
          <span className="truncate max-w-[120px]">{channelStatusLabel}</span>
        </span>
      </div>

      <div className="header-actions">
        {cookieAlertState && (
          <CookieAlertButton state={cookieAlertState} onClick={() => onOpenDialog('connection')} />
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Community AI Pool Status and Contribution"
              onClick={onOpenAiKeys}
              className={`ai-pool-btn flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border transition-colors ${
                activeKeysCount > 0
                  ? 'is-healthy bg-primary/10 text-primary border-primary/25 hover:bg-primary/20'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/25 hover:bg-amber-500/20'
              }`}
            >
              <Sparkles size={13} className={`ai-pool-sparkle ${activeKeysCount > 0 ? 'text-primary' : 'text-amber-400'}`} />
              <span className="ai-pool-label">AI Pool</span>
              <span className="font-semibold px-1.5 py-0.2 rounded-full text-[11px] bg-white/10">
                {activeKeysCount}/{totalKeysCount}
              </span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {activeKeysCount > 0
              ? `${activeKeysCount} operational Gemini key(s). Click to view pool or contribute a free key!`
              : 'All Gemini keys currently exhausted! Click to contribute a free key.'}
          </TooltipContent>
        </Tooltip>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Switch theme"
              className="theme-switcher-pill flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border border-border bg-secondary/70 text-foreground hover:bg-secondary transition-colors"
            >
              <Palette size={13} className="text-primary shrink-0" />
              <span className="theme-switcher-label">{activeThemeLabel}</span>
              <ChevronDown size={12} className="text-muted-foreground shrink-0" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-[140px]">
            <DropdownMenuLabel className="text-[11px] text-muted-foreground flex items-center gap-1.5 py-1">
              <Palette size={12} /> Theme
            </DropdownMenuLabel>
            {themes.map((t) => (
              <DropdownMenuItem key={t.id} onClick={() => onSelectTheme(t.id)} className="flex items-center justify-between cursor-pointer">
                <span>{t.label}</span>
                {t.id === theme && <Check size={13} className="text-primary" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Contribute or report a bug" onClick={() => onOpenDialog('contribution')} className="text-muted-foreground hover:text-foreground">
              <Github size={17} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Contribute / Report Bug</TooltipContent>
        </Tooltip>

        {isAuthLoaded && !user && (
          <Button variant="secondary" size="sm" className="login-btn text-xs font-semibold" onClick={() => { window.location.href = getLoginUrl() }}>
            Login with Discord
          </Button>
        )}
        {isAuthLoaded && user && (
          <>
            {!isVoiceConnected ? (
              <span className={`preview-tag ${isListenIn ? 'is-watching' : 'text-amber-400/90 border-amber-400/30'}`}>
                {isListenIn ? 'Watching' : 'Offline'}
              </span>
            ) : (
              <span className="preview-tag is-live">Live</span>
            )}
            <IconControl label={isVoiceConnected ? 'Connection settings' : 'Join voice to control'} onClick={() => onOpenDialog('connection')} disabled={!isVoiceConnected}>
              <Settings2 />
            </IconControl>
            <AccountMenu
              user={user}
              activeKeysCount={activeKeysCount}
              totalKeysCount={totalKeysCount}
              theme={theme}
              themes={themes}
              onSelectTheme={onSelectTheme}
              onOpenPatchNotes={onOpenPatchNotes}
              onOpenAiKeys={onOpenAiKeys}
              onOpenDialog={onOpenDialog}
            />
          </>
        )}
      </div>
    </header>
  )
})
