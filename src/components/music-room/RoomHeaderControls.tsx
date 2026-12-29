import {
  Check,
  ChevronDown,
  Cookie,
  FileText,
  Github,
  Palette,
  Settings2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { DiscordUser } from "@/lib/api";
import { CURRENT_VERSION } from "@/data/patchNotes";
import type { ThemeId, ThemeMeta } from "@/lib/theme";

export interface HeaderThemeConfig {
  theme: ThemeId;
  themes: readonly ThemeMeta[];
  canManageTheme: boolean;
  onSelectTheme: (theme: ThemeId) => void;
}

export function CookieAlertButton({
  state,
  onClick,
}: {
  state: "expired" | "expiring_soon";
  onClick: () => void;
}) {
  const isExpired = state === "expired";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={isExpired ? "YouTube cookies expired" : "YouTube cookies expiring soon"}
          onClick={onClick}
          className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border transition-colors ${
            isExpired
              ? "bg-rose-500/15 text-rose-300 border-rose-500/35 hover:bg-rose-500/25"
              : "bg-amber-500/15 text-amber-300 border-amber-500/35 hover:bg-amber-500/25"
          }`}
        >
          <Cookie size={13} />
          <span className="ai-pool-label">
            {isExpired ? "YT Cookies Expired" : "YT Cookies Expiring"}
          </span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {isExpired
          ? "YouTube cookies expired or triggered bot-check. Click to refresh."
          : "YouTube cookies expire within 7 days. Click to refresh."}
      </TooltipContent>
    </Tooltip>
  );
}

export function AccountMenu({
  user,
  activeKeysCount,
  totalKeysCount,
  theme,
  themes,
  canManageTheme,
  onSelectTheme,
  onOpenPatchNotes,
  onOpenAiKeys,
  onOpenDialog,
}: {
  user: DiscordUser;
  activeKeysCount: number;
  totalKeysCount: number;
  theme: ThemeId;
  themes: readonly ThemeMeta[];
  canManageTheme: boolean;
  onSelectTheme: (theme: ThemeId) => void;
  onOpenPatchNotes: () => void;
  onOpenAiKeys: () => void;
  onOpenDialog: (dialog: "connection" | "help" | "contribution") => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="user-avatar p-0 overflow-hidden"
          aria-label="Account menu"
        >
          {user.avatar ? (
            <img
              src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`}
              alt=""
              className="w-full h-full object-cover rounded-full"
            />
          ) : (
            user.username.charAt(0).toUpperCase()
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Account · {user.username}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {canManageTheme && (
          <>
            <DropdownMenuLabel className="text-[11px] text-muted-foreground flex items-center gap-1.5 py-1">
              <Palette size={12} /> Global Theme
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
            <DropdownMenuSeparator />
          </>
        )}
        {/* Defer modal open by one frame so Radix DropdownMenu restores body pointer-events first */}
        <DropdownMenuItem
          onSelect={() => {
            requestAnimationFrame(() => onOpenDialog("connection"));
          }}
        >
          <Settings2 size={14} className="mr-1.5" /> Connection Settings
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            requestAnimationFrame(() => onOpenAiKeys());
          }}
        >
          <Sparkles size={14} className="mr-1.5" /> Community AI Pool ({activeKeysCount}/
          {totalKeysCount})
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            requestAnimationFrame(() => onOpenPatchNotes());
          }}
        >
          <FileText size={14} className="mr-1.5" /> Release Notes (v{CURRENT_VERSION})
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            requestAnimationFrame(() => onOpenDialog("contribution"));
          }}
        >
          <Github size={14} className="mr-1.5" /> Contribute / Report Bug
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            localStorage.removeItem("auth_token");
            window.location.reload();
          }}
        >
          Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function HeaderAiPoolButton({
  activeKeysCount,
  totalKeysCount,
  onOpenAiKeys,
}: {
  activeKeysCount: number;
  totalKeysCount: number;
  onOpenAiKeys: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label="Community AI Pool Status and Contribution"
          onClick={onOpenAiKeys}
          className={`ai-pool-btn flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border transition-colors ${
            activeKeysCount > 0
              ? "is-healthy bg-primary/10 text-primary border-primary/25 hover:bg-primary/20"
              : "bg-amber-500/10 text-amber-400 border-amber-500/25 hover:bg-amber-500/20"
          }`}
        >
          <Sparkles
            size={13}
            className={`ai-pool-sparkle ${activeKeysCount > 0 ? "text-primary" : "text-amber-400"}`}
          />
          <span className="ai-pool-label">AI Pool</span>
          <span className="font-semibold px-1.5 py-0.2 rounded-full text-[11px] bg-white/10">
            {activeKeysCount}/{totalKeysCount}
          </span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {activeKeysCount > 0
          ? `${activeKeysCount} operational Gemini key(s). Click to view pool or contribute a free key!`
          : "All Gemini keys currently exhausted! Click to contribute a free key."}
      </TooltipContent>
    </Tooltip>
  );
}

export function HeaderThemePicker({ themeConfig }: { themeConfig: HeaderThemeConfig }) {
  if (!themeConfig.canManageTheme) return null;
  const activeThemeLabel =
    themeConfig.themes.find((t) => t.id === themeConfig.theme)?.label ?? "Theme";
  return (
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
        {themeConfig.themes.map((t) => (
          <DropdownMenuItem
            key={t.id}
            onClick={() => themeConfig.onSelectTheme(t.id)}
            className="flex items-center justify-between cursor-pointer"
          >
            <span>{t.label}</span>
            {t.id === themeConfig.theme && <Check size={13} className="text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
