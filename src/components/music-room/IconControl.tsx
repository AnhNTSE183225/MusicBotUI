import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import logoIcon from "@/assets/logo_icon.svg";
import type { DiscordUser } from "@/lib/api";
import { resolveDiscordAvatarUrl } from "@/types/music";

export function IconControl({
  label,
  children,
  onClick,
  active = false,
  disabled = false,
  className = "",
}: {
  label: string;
  children: ReactNode;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
          aria-pressed={active}
          disabled={disabled}
          onClick={onClick}
          className={`${active ? "text-primary" : "text-muted-foreground"} ${className}`}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function GitHubRepoLinks() {
  return (
    <div className="w-full border-t border-white/10 pt-4 flex flex-col items-center gap-2 text-xs text-muted-foreground">
      <span>Want to contribute or report a bug?</span>
      <div className="flex items-center gap-4 text-foreground/80 font-medium">
        <a
          href="https://github.com/AnhNTSE183225/MusicBotUI"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-primary transition-colors inline-flex items-center gap-1"
        >
          UI GitHub <ArrowUpRight size={12} />
        </a>
        <span>·</span>
        <a
          href="https://github.com/AnhNTSE183225/music-bot"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-primary transition-colors inline-flex items-center gap-1"
        >
          Backend GitHub <ArrowUpRight size={12} />
        </a>
      </div>
    </div>
  );
}

export function RequesterAvatar({
  requestedBy,
  requestedAvatar,
  user,
  sizeClass = "tiny-avatar !p-0 object-cover",
  aiClass = "w-4 h-4 rounded-full bg-[#141c21] p-0.5 border border-[#00E676]/35 !object-contain shrink-0",
  fallbackClass = "tiny-avatar",
}: {
  requestedBy: string;
  requestedAvatar?: string | null | undefined;
  user: DiscordUser | null;
  sizeClass?: string;
  aiClass?: string;
  fallbackClass?: string;
}) {
  const isAi =
    requestedBy === "AI Auto-Queue" ||
    requestedAvatar === logoIcon ||
    requestedAvatar === "/logo_icon.svg";
  if (isAi) {
    return <img src={logoIcon} alt="AI Auto-Queue" className={aiClass} />;
  }
  const matchedUserAvatar =
    user && user.username === requestedBy ? resolveDiscordAvatarUrl(user) : null;
  const avatarSrc = requestedAvatar || matchedUserAvatar;
  if (avatarSrc) {
    return <img src={avatarSrc} alt="" className={sizeClass} />;
  }
  if (!requestedBy) return null;
  return <span className={fallbackClass}>{requestedBy.charAt(0).toUpperCase()}</span>;
}
