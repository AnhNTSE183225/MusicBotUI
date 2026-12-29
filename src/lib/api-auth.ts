import { fetchApi } from "./api-client";

export interface DiscordUser {
  id: string;
  username: string;
  discriminator?: string | null;
  global_name?: string | null;
  avatar?: string | null;
}

export interface AuthSessionResult {
  user: DiscordUser | null;
  isGlobalAdmin: boolean;
}

export async function checkAuthSession(): Promise<AuthSessionResult> {
  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get("token");
  if (token) {
    localStorage.setItem("auth_token", token);
    window.history.replaceState({}, document.title, window.location.pathname);
  }

  try {
    const userData = await fetchApi<{ user?: DiscordUser | null; is_global_admin?: boolean }>(
      "/me",
    );
    return {
      user: userData.user ?? null,
      isGlobalAdmin: Boolean(userData.is_global_admin),
    };
  } catch {
    return { user: null, isGlobalAdmin: false };
  }
}

export async function checkAuth(): Promise<DiscordUser | null> {
  const result = await checkAuthSession();
  return result.user;
}

export interface VoiceListener {
  id: string;
  name: string;
  avatar?: string | null;
}

export interface GuildSession {
  id: string;
  name: string;
  icon?: string | null;
  channel_id?: string | null | undefined;
  channel_name?: string | null | undefined;
  bot_connected: boolean;
  bot_channel_name?: string | null;
  listener_count?: number;
  is_admin?: boolean;
}

interface RawGuildEntry {
  id?: string | number;
  name?: string;
  icon?: string | null;
  channel_id?: string | number | null;
  channel_name?: string | null;
  bot_connected?: boolean;
  bot_channel_name?: string | null;
  listener_count?: number;
  is_admin?: boolean;
}

interface RawVoiceSessionEntry {
  guild_id?: string | number;
  guild_name?: string;
  guild_icon?: string | null;
  channel_id?: string | number | null;
  channel_name?: string | null;
  bot_connected?: boolean;
  is_admin?: boolean;
}

interface GuildsApiPayload {
  guilds?: RawGuildEntry[];
  sessions?: RawVoiceSessionEntry[];
}

function mapRawGuild(g: RawGuildEntry): GuildSession {
  return {
    id: String(g.id ?? ""),
    name: g.name || "Server",
    icon: g.icon || null,
    channel_id: g.channel_id ? String(g.channel_id) : undefined,
    channel_name: g.channel_name || undefined,
    bot_connected: Boolean(g.bot_connected),
    bot_channel_name: g.bot_channel_name ?? null,
    listener_count: typeof g.listener_count === "number" ? g.listener_count : 0,
    is_admin: Boolean(g.is_admin),
  };
}

function mapRawSession(s: RawVoiceSessionEntry): GuildSession {
  return {
    id: String(s.guild_id ?? ""),
    name: s.guild_name || "Server",
    icon: s.guild_icon || null,
    channel_id: s.channel_id ? String(s.channel_id) : undefined,
    channel_name: s.channel_name || undefined,
    bot_connected: Boolean(s.bot_connected),
    is_admin: Boolean(s.is_admin),
  };
}

export async function getGuilds(): Promise<{ guilds: GuildSession[] }> {
  try {
    let data: GuildsApiPayload | null = null;
    try {
      data = await fetchApi<GuildsApiPayload>("/guilds");
    } catch {
      data = await fetchApi<GuildsApiPayload>("/voice_status");
    }

    if (data?.guilds && Array.isArray(data.guilds)) {
      return { guilds: data.guilds.map(mapRawGuild) };
    }

    if (data?.sessions && Array.isArray(data.sessions)) {
      return { guilds: data.sessions.map(mapRawSession) };
    }
    return { guilds: [] };
  } catch (e) {
    console.error("Failed to fetch guilds", e);
    return { guilds: [] };
  }
}
