import {
  ArrowDownToLine,
  ArrowUpRight,
  Bug,
  Check,
  ChevronDown,
  Github,
  Palette,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getLoginUrl } from "@/lib/api";
import { GitHubRepoLinks } from "@/components/music-room/IconControl";
import { YoutubeCookiesPanel } from "@/components/music-room/YoutubeCookiesPanel";
import { getThemeLogo } from "@/components/themes/themeLogo";
import {
  ThemeBackdrop,
  ThemeCardAccent,
  ThemeHeaderDivider,
  ThemeSignInSideAccent,
} from "@/components/themes/ThemeDecorations";
import type { ThemeId, ThemeMeta } from "@/lib/theme";
import type { YoutubeCookiesController } from "@/hooks/useYoutubeCookiesStatus";

export { ListenInBanner, SessionBand } from "@/components/music-room/SessionBand";

function AuthGateThemePicker({
  theme,
  themes,
  onSelectTheme,
}: {
  theme: ThemeId;
  themes: readonly ThemeMeta[];
  onSelectTheme: (next: ThemeId) => void;
}) {
  const activeLabel = themes.find((t) => t.id === theme)?.label ?? theme;
  return (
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
            <DropdownMenuItem
              key={t.id}
              onClick={() => onSelectTheme(t.id)}
              className="flex items-center justify-between cursor-pointer"
            >
              <span>{t.label}</span>
              {t.id === theme && <Check size={13} className="text-primary" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function AuthGateGhostPreview() {
  return (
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
  );
}

export function AuthGateOverlay({
  theme = "inferno",
  themes,
  onSelectTheme,
}: {
  theme?: ThemeId;
  themes?: readonly ThemeMeta[];
  onSelectTheme?: (next: ThemeId) => void;
}) {
  return (
    <div className="signin-gate fixed inset-0 z-50 flex flex-col items-center justify-center p-4 overflow-hidden">
      {theme !== "emerald" && (
        <>
          <div className="signin-garland-wrap">
            <ThemeHeaderDivider theme={theme} />
          </div>
          <ThemeBackdrop theme={theme} intensity="signin" />
        </>
      )}
      {themes && onSelectTheme && (
        <AuthGateThemePicker theme={theme} themes={themes} onSelectTheme={onSelectTheme} />
      )}
      <AuthGateGhostPreview />

      <div className="relative w-full max-w-[440px] z-[3]">
        <ThemeSignInSideAccent theme={theme} />
        <div className="signin-card relative p-7 text-center glass-surface flex flex-col items-center gap-5">
          <ThemeCardAccent theme={theme} drips={["38%", "78%"]} />
          <div className="flex flex-col items-center gap-2">
            <span className="brand-logo-wrap is-large">
              <img
                src={getThemeLogo(theme)}
                alt="MusicBỏTúi Logo"
                className="w-20 h-20 object-contain"
              />
            </span>
            <p className="eyebrow mt-1">WELCOME TO THE ROOM</p>
            <div className="logo-text text-2xl">
              <span className="music">Music</span>
              <span className="botui">BỏTúi</span>
            </div>
          </div>
          <div className="space-y-2">
            <h2 className="text-[26px] font-bold tracking-tight font-display">Sign in to listen</h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              Connect your Discord account to access your listening room, view the shared queue, and
              control MusicBỏTúi playback.
            </p>
          </div>
          <Button
            size="lg"
            className="w-full font-semibold rounded-full"
            onClick={() => {
              window.location.href = getLoginUrl();
            }}
          >
            Login with Discord
          </Button>
          <GitHubRepoLinks />
        </div>
      </div>

      {theme === "christmas" && (
        <div className="signin-snow-drift" aria-hidden="true">
          <span>Music brings us together.</span>
        </div>
      )}
      {theme === "inferno" && (
        <div className="signin-inferno-tagline" aria-hidden="true">
          <span>Music brings us together.</span>
        </div>
      )}
    </div>
  );
}

export function RoomInfoDialog({
  dialog,
  isVoiceConnected,
  theme = "emerald",
  youtubeCookies,
  onChangeDialog,
}: {
  dialog: "connection" | "help" | "contribution" | null;
  isVoiceConnected: boolean;
  theme?: ThemeId;
  youtubeCookies?: YoutubeCookiesController;
  onChangeDialog: (next: "connection" | "help" | "contribution" | null) => void;
}) {
  const logoSrc = getThemeLogo(theme);
  return (
    <Dialog
      open={dialog !== null}
      onOpenChange={(open) => {
        if (!open) onChangeDialog(null);
      }}
    >
      {dialog === "contribution" ? (
        <DialogContent className="connection-dialog max-w-lg">
          <ThemeCardAccent theme={theme} variant="modal" />
          <DialogHeader>
            <div className="dialog-icon flex items-center gap-2">
              <img src={logoSrc} alt="MusicBỏTúi" className="w-8 h-8 object-contain" />
            </div>
            <DialogTitle>Contribute to MusicBỏTúi &amp; Report Bugs</DialogTitle>
            <DialogDescription>
              MusicBỏTúi is open source! Have an idea, found an issue, or want to build new
              features? We&apos;d love your contributions.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-left">
            <div className="p-3.5 rounded-lg border border-border bg-card/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                  Frontend UI
                </span>
                <a
                  href="https://github.com/AnhNTSE183225/MusicBotUI"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                >
                  AnhNTSE183225/MusicBotUI <ArrowUpRight size={12} />
                </a>
              </div>
              <p className="text-xs text-muted-foreground">
                React 19 web app with synchronized lyrics, playback controls, and queue.
              </p>
              <div className="flex gap-2 pt-1">
                <Button variant="outline" size="sm" asChild className="h-7 text-xs">
                  <a
                    href="https://github.com/AnhNTSE183225/MusicBotUI"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Github size={13} className="mr-1" /> View Repo
                  </a>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  asChild
                  className="h-7 text-xs text-amber-400 hover:text-amber-300"
                >
                  <a
                    href="https://github.com/AnhNTSE183225/MusicBotUI/issues"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Bug size={13} className="mr-1" /> Report UI Bug
                  </a>
                </Button>
              </div>
            </div>
            <div className="p-3.5 rounded-lg border border-border bg-card/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                  Backend Bot
                </span>
                <a
                  href="https://github.com/AnhNTSE183225/music-bot"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                >
                  AnhNTSE183225/music-bot <ArrowUpRight size={12} />
                </a>
              </div>
              <p className="text-xs text-muted-foreground">
                Discord bot voice player, yt-dlp audio streaming, Axum REST endpoints.
              </p>
              <div className="flex gap-2 pt-1">
                <Button variant="outline" size="sm" asChild className="h-7 text-xs">
                  <a
                    href="https://github.com/AnhNTSE183225/music-bot"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Github size={13} className="mr-1" /> View Repo
                  </a>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  asChild
                  className="h-7 text-xs text-amber-400 hover:text-amber-300"
                >
                  <a
                    href="https://github.com/AnhNTSE183225/music-bot/issues"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Bug size={13} className="mr-1" /> Report Bot Bug
                  </a>
                </Button>
              </div>
            </div>
          </div>
          <Button onClick={() => onChangeDialog(null)}>Close</Button>
        </DialogContent>
      ) : (
        <DialogContent className="connection-dialog">
          <ThemeCardAccent theme={theme} variant="modal" />
          <DialogHeader>
            <div className="dialog-icon flex items-center gap-2">
              <img src={logoSrc} alt="MusicBỏTúi" className="w-8 h-8 object-contain" />
            </div>
            <DialogTitle>
              {dialog === "help" ? "Your shared listening room" : "Connect MusicBỏTúi"}
            </DialogTitle>
            <DialogDescription>
              {dialog === "help"
                ? "This is a live session connected to your Discord bot."
                : "You are currently connected to Discord with MusicBỏTúi."}
            </DialogDescription>
          </DialogHeader>
          <div className="connection-detail">
            <span>Discord connection</span>
            <span className="text-muted-foreground">
              {isVoiceConnected ? "Connected to voice" : "Not in voice channel"}
            </span>
          </div>
          {dialog === "connection" && youtubeCookies?.isAdmin && youtubeCookies.status && (
            <YoutubeCookiesPanel
              status={youtubeCookies.status}
              onStatusUpdated={youtubeCookies.applyStatus}
            />
          )}
          <div className="connection-detail">
            <span>Want to contribute or report a bug?</span>
            <Button
              variant="link"
              size="sm"
              className="h-auto p-0 text-primary"
              onClick={() => onChangeDialog("contribution")}
            >
              GitHub Repositories
            </Button>
          </div>
          <Button onClick={() => onChangeDialog(null)}>Back to the music</Button>
        </DialogContent>
      )}
    </Dialog>
  );
}

export function DragDropOverlay() {
  return (
    <div className="drag-drop-overlay" role="region" aria-label="Drop YouTube link to queue">
      <div className="drag-drop-content">
        <div className="drag-drop-icon-wrapper">
          <ArrowDownToLine size={32} />
        </div>
        <div>
          <h3 className="drag-drop-title">Drop YouTube link here</h3>
          <p className="drag-drop-desc">Release to immediately add the song to the shared queue</p>
        </div>
      </div>
    </div>
  );
}
