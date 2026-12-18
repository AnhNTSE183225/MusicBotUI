import { ArrowDownToLine, ArrowUpRight, Bug, CalendarDays, Github, Headphones, Plus, Radio, RefreshCw, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { getLoginUrl, type DiscordUser, type GuildSession } from '@/lib/api'
import logoIcon from '@/assets/logo_icon.svg'
import { GitHubRepoLinks } from '@/components/music-room/IconControl'
import { YoutubeCookiesPanel } from '@/components/music-room/YoutubeCookiesPanel'
import type { YoutubeCookiesController } from '@/hooks/useYoutubeCookiesStatus'

export function SessionBand({
  summoned,
  currentGuildName,
  currentVoiceChannelName,
  isVoiceConnected,
  stopVotes,
  stopVotesReq,
  onSummon,
  onStop,
}: {
  summoned: boolean
  currentGuildName: string
  currentVoiceChannelName: string
  isVoiceConnected: boolean
  stopVotes: number
  stopVotesReq: number
  onSummon: () => void
  onStop: () => void
}) {
  return (
    <div className="session-band">
      <div className="voice-icon"><Radio size={19} /></div>
      <div className="session-info">
        <strong>{summoned ? `Together in ${currentGuildName}` : `Waiting in ${currentGuildName}`}</strong>
        <span>{summoned ? `${currentGuildName} · #${currentVoiceChannelName}` : 'MusicBỏTúi is not in this channel'}</span>
      </div>
      <div className="session-status">
        {summoned ? (
          <><span className="status-dot" />Connected</>
        ) : (
          <Button size="sm" onClick={onSummon} disabled={!isVoiceConnected}><Plus size={14} />Summon bot</Button>
        )}
      </div>
      <span className="session-divider" />
      {summoned ? (
        <Button variant="ghost" className="session-menu relative hover:text-red-400 hover:bg-red-500/10" style={{ marginRight: '8px', color: '#ef4444' }} onClick={onStop} disabled={!isVoiceConnected}>
          <Square size={15} className="mr-1.5" fill="currentColor" />
          Stop Bot
          <span className="absolute -top-1.5 -right-1.5 text-[10px] font-semibold bg-red-500/30 text-red-300 px-1.5 py-[1px] rounded pointer-events-none border border-red-500/30">
            {stopVotes}/{stopVotesReq || 1}
          </span>
        </Button>
      ) : (
        <Button variant="ghost" className="session-menu" onClick={onSummon} disabled={!isVoiceConnected}>
          <Headphones size={15} />Join channel
        </Button>
      )}
    </div>
  )
}

export function AuthGateOverlay() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="max-w-md w-full p-8 text-center glass-surface flex flex-col items-center gap-6 rounded-2xl border border-white/10 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        <div className="flex flex-col items-center gap-2.5">
          <img src={logoIcon} alt="MusicBỏTúi Logo" className="w-16 h-16 object-contain filter drop-shadow-[0_4px_16px_rgba(0,230,118,0.35)]" />
          <div className="logo-text text-2xl pt-1"><span className="music">Music</span><span className="botui">BỏTúi</span></div>
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-semibold tracking-tight">Sign in to listen</h2>
          <p className="text-muted-foreground text-sm">
            Connect your Discord account to access your listening room, view the shared queue, and control MusicBỏTúi playback.
          </p>
        </div>
        <Button size="lg" className="w-full font-semibold" onClick={() => { window.location.href = getLoginUrl() }}>
          Login with Discord
        </Button>
        <GitHubRepoLinks />
      </div>
    </div>
  )
}

export function VoiceGateOverlay({
  user,
  currentGuild,
  isCheckingVoice,
  onRefreshVoice,
  onOpenSchedule,
}: {
  user: DiscordUser
  currentGuild?: GuildSession
  isCheckingVoice: boolean
  onRefreshVoice: () => void
  onOpenSchedule: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="max-w-md w-full p-8 text-center glass-surface flex flex-col items-center gap-6 rounded-2xl border border-white/10 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        <div className="flex flex-col items-center gap-2.5">
          <img src={logoIcon} alt="MusicBỏTúi Logo" className="w-16 h-16 object-contain filter drop-shadow-[0_4px_16px_rgba(0,230,118,0.35)]" />
          <div className="logo-text text-2xl pt-1"><span className="music">Music</span><span className="botui">BỏTúi</span></div>
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-semibold tracking-tight">Join a voice channel</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            You are signed in as <strong className="text-foreground">{user.username}</strong>, but you are not currently in a voice channel in {currentGuild ? <strong className="text-foreground">{currentGuild.name}</strong> : 'a Discord server where MusicBỏTúi is present'}.
          </p>
          <p className="text-muted-foreground text-xs">
            Hop into any voice channel in Discord so MusicBỏTúi can stream music, sync lyrics, and manage the queue.
          </p>
        </div>
        <div className="w-full flex flex-col gap-2.5 pt-1">
          <Button size="lg" className="w-full font-semibold flex items-center justify-center gap-2" onClick={onRefreshVoice} disabled={isCheckingVoice}>
            <RefreshCw className={`w-4 h-4 ${isCheckingVoice ? 'animate-spin' : ''}`} />
            {isCheckingVoice ? 'Checking channel status...' : "I've joined a voice channel"}
          </Button>
          <Button variant="outline" size="lg" className="w-full font-medium flex items-center justify-center gap-2 cursor-pointer" onClick={onOpenSchedule}>
            <CalendarDays className="w-4 h-4 text-primary" />View Server Calendar &amp; Events
          </Button>
          <div className="flex items-center justify-between text-xs text-muted-foreground px-1 pt-1">
            <span>Wrong Discord account?</span>
            <button type="button" className="text-primary hover:underline font-medium cursor-pointer" onClick={() => { localStorage.removeItem('auth_token'); window.location.reload() }}>
              Log out
            </button>
          </div>
        </div>
        <GitHubRepoLinks />
      </div>
    </div>
  )
}

export function RoomInfoDialog({
  dialog,
  isVoiceConnected,
  youtubeCookies,
  onChangeDialog,
}: {
  dialog: 'connection' | 'help' | 'contribution' | null
  isVoiceConnected: boolean
  youtubeCookies?: YoutubeCookiesController
  onChangeDialog: (next: 'connection' | 'help' | 'contribution' | null) => void
}) {
  return (
    <Dialog open={dialog !== null} onOpenChange={(open) => { if (!open) onChangeDialog(null) }}>
      {dialog === 'contribution' ? (
        <DialogContent className="connection-dialog max-w-lg">
          <DialogHeader>
            <div className="dialog-icon flex items-center gap-2"><img src={logoIcon} alt="MusicBỏTúi" className="w-8 h-8 object-contain" /></div>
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
          <DialogHeader>
            <div className="dialog-icon flex items-center gap-2"><img src={logoIcon} alt="MusicBỏTúi" className="w-8 h-8 object-contain" /></div>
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
