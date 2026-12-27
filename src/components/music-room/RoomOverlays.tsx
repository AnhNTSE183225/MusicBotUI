import { memo } from 'react'
import { ArrowDownToLine, ArrowUpRight, Bell, Bug, Check, ChevronDown, ExternalLink, Github, Headphones, Palette, Plus, Radio, RefreshCw, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { getLoginUrl, type DiscordUser, type GuildSession, type VoiceListener } from '@/lib/api'
import { GitHubRepoLinks } from '@/components/music-room/IconControl'
import { YoutubeCookiesPanel } from '@/components/music-room/YoutubeCookiesPanel'
import {
  getThemeLogo,
  ThemeBackdrop,
  ThemeCardAccent,
  ThemeHeaderDivider,
  ThemeListenInAccent,
  ThemeSignInSideAccent,
} from '@/components/themes/ThemeDecorations'
import type { ThemeId, ThemeMeta } from '@/lib/theme'
import type { YoutubeCookiesController } from '@/hooks/useYoutubeCookiesStatus'

function SessionAvatarStack({
  listeners,
  listenerCount,
}: {
  listeners: VoiceListener[]
  listenerCount: number
}) {
  const visible = listeners.slice(0, 4)
  const overflow = Math.max(0, listenerCount - visible.length)
  return (
    <div className="session-avatar-stack" aria-label={`${listenerCount} listeners in voice`}>
      {visible.map((l) =>
        l.avatar ? (
          <img key={l.id} src={l.avatar} alt={l.name} title={l.name} className="session-listener-avatar" />
        ) : (
          <span key={l.id} title={l.name} className="session-listener-avatar is-fallback">
            {l.name.charAt(0).toUpperCase()}
          </span>
        ),
      )}
      {overflow > 0 && <span className="session-listener-avatar is-more">+{overflow}</span>}
    </div>
  )
}

function SessionBandCopy({
  summoned,
  currentGuildName,
  displayChannel,
  listenerCount,
  isListenIn,
}: {
  summoned: boolean
  currentGuildName: string
  displayChannel: string | null
  listenerCount: number
  isListenIn: boolean
}) {
  if (isListenIn) {
    let primary = `Waiting in ${currentGuildName}`
    if (listenerCount > 0) {
      primary = `${listenerCount} listening`
    } else if (summoned) {
      primary = `Playing in ${currentGuildName}`
    }
    const secondary = summoned
      ? `${currentGuildName}${displayChannel ? ` · #${displayChannel}` : ''}`
      : 'MusicBỏTúi is not currently in a voice channel'
    return (
      <div className="session-info">
        <strong>
          {primary}
          {displayChannel ? <span className="font-normal text-muted-foreground"> in #{displayChannel}</span> : null}
        </strong>
        <span>{secondary}</span>
      </div>
    )
  }
  return (
    <div className="session-info">
      <strong>{summoned ? `Together in ${currentGuildName}` : `Waiting in ${currentGuildName}`}</strong>
      <span>{summoned ? `${currentGuildName} · #${displayChannel || 'voice'}` : 'MusicBỏTúi is not in this channel'}</span>
    </div>
  )
}

function SessionBandActions({
  summoned,
  isVoiceConnected,
  isListenIn,
  stopVotes,
  stopVotesReq,
  onSummon,
  onStop,
}: {
  summoned: boolean
  isVoiceConnected: boolean
  isListenIn: boolean
  stopVotes: number
  stopVotesReq: number
  onSummon: () => void
  onStop: () => void
}) {
  if (isListenIn) {
    return (
      <div className="session-status">
        <Button variant="outline" size="sm" asChild className="h-8 text-xs rounded-full">
          <a href="https://discord.com/channels/@me" target="_blank" rel="noopener noreferrer">
            <ExternalLink size={13} className="mr-1.5" />Open Discord
          </a>
        </Button>
      </div>
    )
  }
  return (
    <>
      <div className="session-status">
        {summoned ? (
          <><span className="status-dot" />Connected</>
        ) : (
          <Button size="sm" onClick={onSummon} disabled={!isVoiceConnected}><Plus size={14} />Summon bot</Button>
        )}
      </div>
      <span className="session-divider" />
      {summoned ? (
        <Button variant="outline" size="sm" className="session-stop-btn relative" onClick={onStop} disabled={!isVoiceConnected} title="Vote to stop the bot">
          <Square size={13} className="mr-1.5" fill="currentColor" />
          Stop Bot
          <span className="session-vote-chip">{stopVotes}/{stopVotesReq || 1}</span>
        </Button>
      ) : (
        <Button variant="ghost" className="session-menu" onClick={onSummon} disabled={!isVoiceConnected}>
          <Headphones size={15} />Join channel
        </Button>
      )}
    </>
  )
}

export const SessionBand = memo(function SessionBand({
  summoned,
  currentGuildName,
  currentVoiceChannelName,
  botChannelName,
  listenerCount,
  listeners,
  isVoiceConnected,
  isListenIn,
  theme,
  stopVotes,
  stopVotesReq,
  onSummon,
  onStop,
}: {
  summoned: boolean
  currentGuildName: string
  currentVoiceChannelName: string
  botChannelName: string | null
  listenerCount: number
  listeners: VoiceListener[]
  isVoiceConnected: boolean
  isListenIn: boolean
  theme: ThemeId
  stopVotes: number
  stopVotesReq: number
  onSummon: () => void
  onStop: () => void
}) {
  const displayChannel = botChannelName || (isVoiceConnected ? currentVoiceChannelName : null)
  const showAvatars = isListenIn && listeners.length > 0

  return (
    <div className="session-band relative">
      <ThemeCardAccent theme={theme} drips={['55%']} />
      {showAvatars ? (
        <SessionAvatarStack listeners={listeners} listenerCount={listenerCount} />
      ) : (
        <div className="voice-icon"><Radio size={18} /></div>
      )}
      <SessionBandCopy
        summoned={summoned}
        currentGuildName={currentGuildName}
        displayChannel={displayChannel}
        listenerCount={listenerCount}
        isListenIn={isListenIn}
      />
      <SessionBandActions
        summoned={summoned}
        isVoiceConnected={isVoiceConnected}
        isListenIn={isListenIn}
        stopVotes={stopVotes}
        stopVotesReq={stopVotesReq}
        onSummon={onSummon}
        onStop={onStop}
      />
    </div>
  )
})

export function ListenInBanner({
  user,
  currentGuild,
  isCheckingVoice,
  theme,
  onRefreshVoice,
}: {
  user: DiscordUser
  currentGuild?: GuildSession
  isCheckingVoice: boolean
  theme: ThemeId
  onRefreshVoice: () => void
}) {
  return (
    <section className="listen-in-banner relative" aria-label="Listen-in mode">
      <ThemeCardAccent theme={theme} drips={['22%', '64%']} />
      <div className="listen-in-bell">
        <Bell size={18} />
        <ThemeListenInAccent theme={theme} />
      </div>
      <div className="listen-in-copy">
        <p className="listen-in-title">
          You&apos;re listening in as <span className="listen-in-user">{user.username}</span>
        </p>
        <p className="listen-in-sub">
          Join any voice channel in {currentGuild ? <strong className="text-foreground font-medium">{currentGuild.name}</strong> : 'a Discord server where MusicBỏTúi is present'} to add songs, vote and control playback.
        </p>
      </div>
      <div className="listen-in-actions">
        <Button size="sm" className="listen-in-cta" onClick={onRefreshVoice} disabled={isCheckingVoice}>
          <RefreshCw className={`w-4 h-4 ${isCheckingVoice ? 'animate-spin' : ''}`} />
          {isCheckingVoice ? 'Checking channel status...' : "I've joined a voice channel"}
        </Button>
        <button
          type="button"
          className="listen-in-logout"
          onClick={() => { localStorage.removeItem('auth_token'); window.location.reload() }}
        >
          Wrong account? Log out
        </button>
      </div>
    </section>
  )
}

export function AuthGateOverlay({
  theme = 'inferno',
  themes,
  onSelectTheme,
}: {
  theme?: ThemeId
  themes?: readonly ThemeMeta[]
  onSelectTheme?: (next: ThemeId) => void
}) {
  const activeLabel = themes?.find((t) => t.id === theme)?.label ?? theme
  return (
    <div className="signin-gate fixed inset-0 z-50 flex flex-col items-center justify-center p-4 overflow-hidden">
      {theme !== 'emerald' && (
        <>
          <div className="signin-garland-wrap">
            <ThemeHeaderDivider theme={theme} />
          </div>
          <ThemeBackdrop theme={theme} intensity="signin" />
        </>
      )}
      {themes && onSelectTheme && (
        <div className="signin-theme-picker">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                aria-label="Switch theme"
                className="theme-switcher-pill flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border border-border bg-card/90 text-foreground hover:bg-secondary transition-colors"
              >
                <Palette size={13} className="text-primary shrink-0" />
                <span>{activeLabel}</span>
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
        </div>
      )}
      <div className="signin-room-ghost" aria-hidden="true">
        <div className="signin-ghost-card">
          <div className="h-3 w-24 rounded-full bg-border" />
          <div className="mt-6 h-56 rounded-xl border border-border" />
          <div className="mt-6 h-3 w-1/2 rounded-full bg-border" />
          <div className="mt-3 h-3 w-1/3 rounded-full bg-border" />
        </div>
        <div className="signin-ghost-card space-y-5">
          <div className="h-3 w-20 rounded-full bg-border" />
          <div className="h-10 border-b border-border" />
          <div className="h-10 border-b border-border" />
          <div className="h-10 border-b border-border" />
          <div className="h-10 border-b border-border" />
        </div>
      </div>

      <div className="relative w-full max-w-[440px] z-[3]">
        <ThemeSignInSideAccent theme={theme} />
        <div className="signin-card relative p-7 text-center glass-surface flex flex-col items-center gap-5">
          <ThemeCardAccent theme={theme} drips={['38%', '78%']} />
          <div className="flex flex-col items-center gap-2">
            <span className="brand-logo-wrap is-large">
              <img src={getThemeLogo(theme)} alt="MusicBỏTúi Logo" className="w-20 h-20 object-contain" />
            </span>
            <p className="eyebrow mt-1">WELCOME TO THE ROOM</p>
            <div className="logo-text text-2xl"><span className="music">Music</span><span className="botui">BỏTúi</span></div>
          </div>
          <div className="space-y-2">
            <h2 className="text-[26px] font-bold tracking-tight font-display">Sign in to listen</h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Connect your Discord account to access your listening room, view the shared queue, and control MusicBỏTúi playback.
            </p>
          </div>
          <Button size="lg" className="w-full font-semibold rounded-full" onClick={() => { window.location.href = getLoginUrl() }}>
            Login with Discord
          </Button>
          <GitHubRepoLinks />
        </div>
      </div>

      {theme === 'christmas' && (
        <div className="signin-snow-drift" aria-hidden="true">
          <span>Music brings us together.</span>
        </div>
      )}
      {theme === 'inferno' && (
        <div className="signin-inferno-tagline" aria-hidden="true">
          <span>Music brings us together.</span>
        </div>
      )}
    </div>
  )
}

export function RoomInfoDialog({
  dialog,
  isVoiceConnected,
  theme = 'emerald',
  youtubeCookies,
  onChangeDialog,
}: {
  dialog: 'connection' | 'help' | 'contribution' | null
  isVoiceConnected: boolean
  theme?: ThemeId
  youtubeCookies?: YoutubeCookiesController
  onChangeDialog: (next: 'connection' | 'help' | 'contribution' | null) => void
}) {
  const logoSrc = getThemeLogo(theme)
  return (
    <Dialog open={dialog !== null} onOpenChange={(open) => { if (!open) onChangeDialog(null) }}>
      {dialog === 'contribution' ? (
        <DialogContent className="connection-dialog max-w-lg">
          <ThemeCardAccent theme={theme} variant="modal" />
          <DialogHeader>
            <div className="dialog-icon flex items-center gap-2"><img src={logoSrc} alt="MusicBỏTúi" className="w-8 h-8 object-contain" /></div>
            <DialogTitle>Contribute to MusicBỏTúi &amp; Report Bugs</DialogTitle>
            <DialogDescription>MusicBỏTúi is open source! Have an idea, found an issue, or want to build new features? We&apos;d love your contributions.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-left">
            <div className="p-3.5 rounded-lg border border-border bg-card/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">Frontend UI</span>
                <a href="https://github.com/AnhNTSE183225/MusicBotUI" target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">AnhNTSE183225/MusicBotUI <ArrowUpRight size={12} /></a>
              </div>
              <p className="text-xs text-muted-foreground">React 19 web app with synchronized lyrics, playback controls, and queue.</p>
              <div className="flex gap-2 pt-1">
                <Button variant="outline" size="sm" asChild className="h-7 text-xs"><a href="https://github.com/AnhNTSE183225/MusicBotUI" target="_blank" rel="noopener noreferrer"><Github size={13} className="mr-1" /> View Repo</a></Button>
                <Button variant="ghost" size="sm" asChild className="h-7 text-xs text-amber-400 hover:text-amber-300"><a href="https://github.com/AnhNTSE183225/MusicBotUI/issues" target="_blank" rel="noopener noreferrer"><Bug size={13} className="mr-1" /> Report UI Bug</a></Button>
              </div>
            </div>
            <div className="p-3.5 rounded-lg border border-border bg-card/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">Backend Bot</span>
                <a href="https://github.com/AnhNTSE183225/music-bot" target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">AnhNTSE183225/music-bot <ArrowUpRight size={12} /></a>
              </div>
              <p className="text-xs text-muted-foreground">Discord bot voice player, yt-dlp audio streaming, Axum REST endpoints.</p>
              <div className="flex gap-2 pt-1">
                <Button variant="outline" size="sm" asChild className="h-7 text-xs"><a href="https://github.com/AnhNTSE183225/music-bot" target="_blank" rel="noopener noreferrer"><Github size={13} className="mr-1" /> View Repo</a></Button>
                <Button variant="ghost" size="sm" asChild className="h-7 text-xs text-amber-400 hover:text-amber-300"><a href="https://github.com/AnhNTSE183225/music-bot/issues" target="_blank" rel="noopener noreferrer"><Bug size={13} className="mr-1" /> Report Bot Bug</a></Button>
              </div>
            </div>
          </div>
          <Button onClick={() => onChangeDialog(null)}>Close</Button>
        </DialogContent>
      ) : (
        <DialogContent className="connection-dialog">
          <ThemeCardAccent theme={theme} variant="modal" />
          <DialogHeader>
            <div className="dialog-icon flex items-center gap-2"><img src={logoSrc} alt="MusicBỏTúi" className="w-8 h-8 object-contain" /></div>
            <DialogTitle>{dialog === 'help' ? 'Your shared listening room' : 'Connect MusicBỏTúi'}</DialogTitle>
            <DialogDescription>{dialog === 'help' ? 'This is a live session connected to your Discord bot.' : 'You are currently connected to Discord with MusicBỏTúi.'}</DialogDescription>
          </DialogHeader>
          <div className="connection-detail">
            <span>Discord connection</span>
            <span className="text-muted-foreground">{isVoiceConnected ? 'Connected to voice' : 'Not in voice channel'}</span>
          </div>
          {dialog === 'connection' && youtubeCookies?.isAdmin && youtubeCookies.status && (
            <YoutubeCookiesPanel
              status={youtubeCookies.status}
              onStatusUpdated={youtubeCookies.applyStatus}
            />
          )}
          <div className="connection-detail">
            <span>Want to contribute or report a bug?</span>
            <Button variant="link" size="sm" className="h-auto p-0 text-primary" onClick={() => onChangeDialog('contribution')}>GitHub Repositories</Button>
          </div>
          <Button onClick={() => onChangeDialog(null)}>Back to the music</Button>
        </DialogContent>
      )}
    </Dialog>
  )
}

export function DragDropOverlay() {
  return (
    <div className="drag-drop-overlay" role="region" aria-label="Drop YouTube link to queue">
      <div className="drag-drop-content">
        <div className="drag-drop-icon-wrapper"><ArrowDownToLine size={32} /></div>
        <div>
          <h3 className="drag-drop-title">Drop YouTube link here</h3>
          <p className="drag-drop-desc">Release to immediately add the song to the shared queue</p>
        </div>
      </div>
    </div>
  )
}
