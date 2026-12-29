import { memo } from "react";
import { Bell, ExternalLink, Headphones, Plus, Radio, RefreshCw, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DiscordUser, GuildSession, VoiceListener } from "@/lib/api";
import { ThemeCardAccent, ThemeListenInAccent } from "@/components/themes/ThemeDecorations";
import type { ThemeId } from "@/lib/theme";

function SessionAvatarStack({
  listeners,
  listenerCount,
}: {
  listeners: VoiceListener[];
  listenerCount: number;
}) {
  const visible = listeners.slice(0, 4);
  const overflow = Math.max(0, listenerCount - visible.length);
  return (
    <div className="session-avatar-stack" aria-label={`${listenerCount} listeners in voice`}>
      {visible.map((l) =>
        l.avatar ? (
          <img
            key={l.id}
            src={l.avatar}
            alt={l.name}
            title={l.name}
            className="session-listener-avatar"
          />
        ) : (
          <span key={l.id} title={l.name} className="session-listener-avatar is-fallback">
            {l.name.charAt(0).toUpperCase()}
          </span>
        ),
      )}
      {overflow > 0 && <span className="session-listener-avatar is-more">+{overflow}</span>}
    </div>
  );
}

function SessionBandCopy({
  summoned,
  currentGuildName,
  displayChannel,
  listenerCount,
  isListenIn,
}: {
  summoned: boolean;
  currentGuildName: string;
  displayChannel: string | null;
  listenerCount: number;
  isListenIn: boolean;
}) {
  if (isListenIn) {
    let primary = `Waiting in ${currentGuildName}`;
    if (listenerCount > 0) {
      primary = `${listenerCount} listening`;
    } else if (summoned) {
      primary = `Playing in ${currentGuildName}`;
    }
    const secondary = summoned
      ? `${currentGuildName}${displayChannel ? ` · #${displayChannel}` : ""}`
      : "MusicBỏTúi is not currently in a voice channel";
    return (
      <div className="session-info">
        <strong>
          {primary}
          {displayChannel ? (
            <span className="font-normal text-muted-foreground"> in #{displayChannel}</span>
          ) : null}
        </strong>
        <span>{secondary}</span>
      </div>
    );
  }
  return (
    <div className="session-info">
      <strong>
        {summoned ? `Together in ${currentGuildName}` : `Waiting in ${currentGuildName}`}
      </strong>
      <span>
        {summoned
          ? `${currentGuildName} · #${displayChannel || "voice"}`
          : "MusicBỏTúi is not in this channel"}
      </span>
    </div>
  );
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
  summoned: boolean;
  isVoiceConnected: boolean;
  isListenIn: boolean;
  stopVotes: number;
  stopVotesReq: number;
  onSummon: () => void;
  onStop: () => void;
}) {
  if (isListenIn) {
    return (
      <div className="session-status">
        <Button variant="outline" size="sm" asChild className="h-8 text-xs rounded-full">
          <a href="https://discord.com/channels/@me" target="_blank" rel="noopener noreferrer">
            <ExternalLink size={13} className="mr-1.5" />
            Open Discord
          </a>
        </Button>
      </div>
    );
  }
  return (
    <>
      <div className="session-status">
        {summoned ? (
          <>
            <span className="status-dot" />
            Connected
          </>
        ) : (
          <Button size="sm" onClick={onSummon} disabled={!isVoiceConnected}>
            <Plus size={14} />
            Summon bot
          </Button>
        )}
      </div>
      <span className="session-divider" />
      {summoned ? (
        <Button
          variant="outline"
          size="sm"
          className="session-stop-btn relative"
          onClick={onStop}
          disabled={!isVoiceConnected}
          title="Vote to stop the bot"
        >
          <Square size={13} className="mr-1.5" fill="currentColor" />
          Stop Bot
          <span className="session-vote-chip">
            {stopVotes}/{stopVotesReq || 1}
          </span>
        </Button>
      ) : (
        <Button
          variant="ghost"
          className="session-menu"
          onClick={onSummon}
          disabled={!isVoiceConnected}
        >
          <Headphones size={15} />
          Join channel
        </Button>
      )}
    </>
  );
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
  summoned: boolean;
  currentGuildName: string;
  currentVoiceChannelName: string;
  botChannelName: string | null;
  listenerCount: number;
  listeners: VoiceListener[];
  isVoiceConnected: boolean;
  isListenIn: boolean;
  theme: ThemeId;
  stopVotes: number;
  stopVotesReq: number;
  onSummon: () => void;
  onStop: () => void;
}) {
  const displayChannel = botChannelName || (isVoiceConnected ? currentVoiceChannelName : null);
  const showAvatars = isListenIn && listeners.length > 0;

  return (
    <div className="session-band relative">
      <ThemeCardAccent theme={theme} drips={["55%"]} />
      {showAvatars ? (
        <SessionAvatarStack listeners={listeners} listenerCount={listenerCount} />
      ) : (
        <div className="voice-icon">
          <Radio size={18} />
        </div>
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
  );
});

export function ListenInBanner({
  user,
  currentGuild,
  isCheckingVoice,
  theme,
  onRefreshVoice,
}: {
  user: DiscordUser;
  currentGuild?: GuildSession | undefined;
  isCheckingVoice: boolean;
  theme: ThemeId;
  onRefreshVoice: () => void;
}) {
  return (
    <section className="listen-in-banner relative" aria-label="Listen-in mode">
      <ThemeCardAccent theme={theme} drips={["22%", "64%"]} />
      <div className="listen-in-bell">
        <Bell size={18} />
        <ThemeListenInAccent theme={theme} />
      </div>
      <div className="listen-in-copy">
        <p className="listen-in-title">
          You&apos;re listening in as <span className="listen-in-user">{user.username}</span>
        </p>
        <p className="listen-in-sub">
          Join any voice channel in{" "}
          {currentGuild ? (
            <strong className="text-foreground font-medium">{currentGuild.name}</strong>
          ) : (
            "a Discord server where MusicBỏTúi is present"
          )}{" "}
          to add songs, vote and control playback.
        </p>
      </div>
      <div className="listen-in-actions">
        <Button
          size="sm"
          className="listen-in-cta"
          onClick={onRefreshVoice}
          disabled={isCheckingVoice}
        >
          <RefreshCw className={`w-4 h-4 ${isCheckingVoice ? "animate-spin" : ""}`} />
          {isCheckingVoice ? "Checking channel status..." : "I've joined a voice channel"}
        </Button>
        <button
          type="button"
          className="listen-in-logout"
          onClick={() => {
            localStorage.removeItem("auth_token");
            window.location.reload();
          }}
        >
          Wrong account? Log out
        </button>
      </div>
    </section>
  );
}
