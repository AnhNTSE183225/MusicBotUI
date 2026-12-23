import { load } from 'js-yaml';

let API_URL = "";
let LOGIN_URL = "";

interface AppYamlConfig {
    api_url: string;
}

function parseAppYamlConfig(raw: unknown): AppYamlConfig | null {
    if (typeof raw !== "object" || raw === null || !("api_url" in raw)) {
        return null;
    }
    const candidate = (raw as { api_url?: unknown }).api_url;
    if (typeof candidate !== "string" || candidate.trim() === "") {
        return null;
    }
    return { api_url: candidate };
}

function normalizeRequestHeaders(headersInit?: HeadersInit): Record<string, string> {
    const out: Record<string, string> = {};
    if (!headersInit) return out;
    if (headersInit instanceof Headers) {
        headersInit.forEach((value, key) => {
            out[key] = value;
        });
        return out;
    }
    if (Array.isArray(headersInit)) {
        for (const [key, value] of headersInit) {
            out[key] = value;
        }
        return out;
    }
    return { ...headersInit };
}

export async function initConfig() {
    if (API_URL) return;
    try {
        const activeProfile = (import.meta.env.PROFILE || import.meta.env.VITE_PROFILE || "DEV").trim().toUpperCase();
        const configFile = activeProfile === "PROD" ? "/config.prod.yaml" : "/config.dev.yaml";

        const configRes = await fetch(configFile);
        if (!configRes.ok) {
            throw new Error(`Failed to load ${configFile}: ${configRes.statusText}`);
        }

        const yamlText = await configRes.text();
        const config = parseAppYamlConfig(load(yamlText));

        if (!config) {
            throw new Error(`api_url not found in ${configFile}`);
        }

        const baseUrl = config.api_url;
        API_URL = baseUrl + "/api";
        LOGIN_URL = baseUrl + "/login";
    } catch (e) {
        console.error("Failed to load configuration", e);
        throw e;
    }
}

export function getLoginUrl() {
    return LOGIN_URL;
}

async function fetchWithRetry(url: string, options: RequestInit, maxAttempts: number): Promise<Response> {
    let lastErr: unknown = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            return await fetch(url, options);
        } catch (err) {
            lastErr = err;
            if (attempt < maxAttempts) {
                await new Promise((r) => setTimeout(r, attempt * 250));
            }
        }
    }
    throw lastErr instanceof Error ? lastErr : new Error("Network request failed");
}

async function extractApiErrorMessage(res: Response): Promise<string> {
    try {
        const data: unknown = await res.json();
        if (typeof data === "object" && data !== null && "detail" in data) {
            const detail = (data as { detail?: unknown }).detail;
            if (detail !== undefined && detail !== null) {
                return typeof detail === 'string' ? detail : JSON.stringify(detail);
            }
        }
    } catch {
        const body = await res.text().catch(() => '');
        if (body) return body;
    }
    return `API error: ${res.status}`;
}

export async function fetchApi<T = unknown>(endpoint: string, options: RequestInit = {}): Promise<T> {
    await initConfig();
    const token = localStorage.getItem('auth_token');

    const headers = normalizeRequestHeaders(options.headers);
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const requestOptions: RequestInit = { ...options, headers };
    const isGet = !requestOptions.method || requestOptions.method.toUpperCase() === "GET";
    const res = await fetchWithRetry(`${API_URL}${endpoint}`, requestOptions, isGet ? 3 : 1);

    if (res.status === 401) {
        throw new Error("Unauthorized");
    }
    if (!res.ok) {
        throw new Error(await extractApiErrorMessage(res));
    }
    return (await res.json()) as T;
}

export interface DiscordUser {
    id: string;
    username: string;
    discriminator?: string | null;
    global_name?: string | null;
    avatar?: string | null;
}

export async function checkAuth(): Promise<DiscordUser | null> {
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token');
    if (token) {
        localStorage.setItem('auth_token', token);
        window.history.replaceState({}, document.title, window.location.pathname);
    }

    try {
        const userData = await fetchApi<{ user?: DiscordUser | null }>("/me");
        return userData.user ?? null;
    } catch {
        return null;
    }
}

export interface GuildSession {
    id: string;
    name: string;
    icon?: string | null;
    channel_id?: string;
    channel_name?: string;
    bot_connected: boolean;
    is_admin?: boolean;
}

interface RawGuildEntry {
    id?: string | number;
    name?: string;
    icon?: string | null;
    channel_id?: string | number | null;
    channel_name?: string | null;
    bot_connected?: boolean;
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

export async function getGuilds(): Promise<{ guilds: GuildSession[] }> {
    try {
        let data: GuildsApiPayload | null = null;
        try {
            data = await fetchApi<GuildsApiPayload>("/guilds");
        } catch {
            data = await fetchApi<GuildsApiPayload>("/voice_status");
        }

        if (data?.guilds && Array.isArray(data.guilds)) {
            const guilds: GuildSession[] = data.guilds.map((g) => ({
                id: String(g.id ?? ''),
                name: g.name || 'Server',
                icon: g.icon || null,
                channel_id: g.channel_id ? String(g.channel_id) : undefined,
                channel_name: g.channel_name || undefined,
                bot_connected: Boolean(g.bot_connected),
                is_admin: Boolean(g.is_admin),
            }));
            return { guilds };
        }

        if (data?.sessions && Array.isArray(data.sessions)) {
            const guilds: GuildSession[] = data.sessions.map((s) => ({
                id: String(s.guild_id ?? ''),
                name: s.guild_name || 'Server',
                icon: s.guild_icon || null,
                channel_id: s.channel_id ? String(s.channel_id) : undefined,
                channel_name: s.channel_name || undefined,
                bot_connected: Boolean(s.bot_connected),
                is_admin: Boolean(s.is_admin),
            }));
            return { guilds };
        }
        return { guilds: [] };
    } catch (e) {
        console.error("Failed to fetch guilds", e);
        return { guilds: [] };
    }
}

export type PlaybackStatus = 'disconnected' | 'idle' | 'loading' | 'playing' | 'paused';
export type QueueSongStatus = 'pending' | 'loading' | 'ready' | 'error';

export interface QueueSongMetadata {
    url?: string;
    title: string;
    artist?: string | null;
    album?: string | null;
    thumbnail?: string | null;
    duration?: number;
    status?: QueueSongStatus;
    queue_id?: string | null;
    error?: string | null;
}

export interface QueueSongRequester {
    requester_id?: string | null;
    requester_name?: string | null;
    requester_avatar?: string | null;
    requester_handle?: string | null;
    requester?: string | null;
    source?: string | null;
}

export type QueueSong = QueueSongMetadata & QueueSongRequester;

export interface QueueTrackState {
    queue: QueueSong[];
    current: QueueSong | null;
    queue_index: number;
    playback_error?: string | null;
}

export interface QueuePlaybackState {
    status: PlaybackStatus;
    volume: number;
    loop: boolean;
    is_playing: boolean;
    is_paused: boolean;
    bot_connected: boolean;
    position: number;
}

export interface QueueVoteState {
    skip_votes?: number;
    skip_votes_required?: number;
    pause_votes?: number;
    pause_votes_required?: number;
    resume_votes?: number;
    resume_votes_required?: number;
    stop_votes?: number;
    stop_votes_required?: number;
}

export interface QueueAiMetadata {
    ai_auto_enabled?: boolean;
    ai_prompt?: string;
    ai_set_by_name?: string | null;
    ai_set_by_avatar?: string | null;
}

export type QueueStateResponse =
    QueueTrackState & QueuePlaybackState & QueueVoteState & QueueAiMetadata;

export interface ControlActionResponse {
    status: string;
    executed?: boolean;
    votes?: number;
    required?: number;
    volume?: number;
    added_count?: number;
    queue_id?: string;
    position?: number;
}

export interface LyricWordPayload {
    begin: number;
    end: number;
    text: string;
    trailing_space?: boolean;
}

export interface LyricLinePayload {
    begin: number;
    end: number;
    text: string;
    words?: LyricWordPayload[] | null;
}

export interface LyricsPayload {
    type: 'syllable' | 'line';
    provider: string;
    intro_offset?: number;
    lines: LyricLinePayload[];
}

export interface LyricsApiResponse {
    lyrics: LyricsPayload | null;
    error?: string;
}

export async function getQueue(guildId: string): Promise<QueueStateResponse> {
    return await fetchApi<QueueStateResponse>(`/queue/${guildId}`);
}

export async function getStreamUrl(guildId: string) {
    await initConfig();
    const token = localStorage.getItem('auth_token');
    return `${API_URL}/stream/${guildId}?token=${token}`;
}

export async function addSong(guildId: string, url: string): Promise<ControlActionResponse> {
    return await fetchApi<ControlActionResponse>(`/queue/${guildId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url })
    });
}

export async function controlJoin(guildId: string): Promise<ControlActionResponse> {
    return await fetchApi<ControlActionResponse>(`/controls/${guildId}/join`, { method: "POST" });
}

export async function controlSkip(guildId: string): Promise<ControlActionResponse> {
    return await fetchApi<ControlActionResponse>(`/controls/${guildId}/skip`, { method: "POST" });
}

export async function controlStop(guildId: string): Promise<ControlActionResponse> {
    return await fetchApi<ControlActionResponse>(`/controls/${guildId}/stop`, { method: "POST" });
}

export async function controlPause(guildId: string): Promise<ControlActionResponse> {
    return await fetchApi<ControlActionResponse>(`/controls/${guildId}/pause`, { method: "POST" });
}

export async function controlResume(guildId: string): Promise<ControlActionResponse> {
    return await fetchApi<ControlActionResponse>(`/controls/${guildId}/resume`, { method: "POST" });
}

export async function controlLoop(guildId: string): Promise<ControlActionResponse> {
    return await fetchApi<ControlActionResponse>(`/controls/${guildId}/loop`, { method: "POST" });
}

export async function controlVolume(guildId: string, volume: number): Promise<ControlActionResponse> {
    return await fetchApi<ControlActionResponse>(`/controls/${guildId}/volume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ volume })
    });
}

export async function controlSkipTo(guildId: string, index: number, queueId?: string): Promise<ControlActionResponse> {
    return await fetchApi<ControlActionResponse>(`/controls/${guildId}/skipto`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(queueId ? { index, queue_id: queueId } : { index })
    });
}

export async function controlRemove(guildId: string, index: number, queueId?: string): Promise<ControlActionResponse> {
    return await fetchApi<ControlActionResponse>(`/controls/${guildId}/remove`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(queueId ? { index, queue_id: queueId } : { index })
    });
}

export async function controlClear(guildId: string): Promise<ControlActionResponse> {
    return await fetchApi<ControlActionResponse>(`/controls/${guildId}/clear`, { method: "POST" });
}

export async function getLyrics(guildId: string): Promise<LyricsApiResponse> {
    return await fetchApi<LyricsApiResponse>(`/lyrics/${guildId}`);
}

// ---------------------------------------------------------------------------
// AI Auto-Queue API
// ---------------------------------------------------------------------------

/** A single AI-suggested song returned from the suggest endpoint. */
export interface AISong {
    title: string;
    artist: string;
    duration: number;
    url: string;
    thumbnail: string;
}

/** Configuration stored server-side for a guild's AI Auto-Queue daemon. */
export interface AIAutoQueueConfig {
    enabled: boolean;
    prompt: string;
    count: number;
    threshold: number;
    set_by_name?: string | null;
    set_by_avatar?: string | null;
}

export async function aiSuggest(
    guildId: string,
    prompt: string,
    count = 5,
): Promise<{ songs: AISong[]; prompt: string }> {
    return await fetchApi<{ songs: AISong[]; prompt: string }>(`/ai/${guildId}/suggest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, count }),
    });
}

export async function aiConfirmSong(guildId: string, songOrUrl: AISong | string): Promise<ControlActionResponse> {
    const payload = typeof songOrUrl === 'string'
        ? { url: songOrUrl }
        : {
            url: songOrUrl.url,
            title: songOrUrl.title,
            artist: songOrUrl.artist,
            thumbnail: songOrUrl.thumbnail,
            duration: songOrUrl.duration,
        };
    return await fetchApi<ControlActionResponse>(`/ai/${guildId}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
}

export async function aiConfirmBatch(guildId: string, songs: AISong[]): Promise<ControlActionResponse> {
    const payload = {
        songs: songs.map(s => ({
            url: s.url,
            title: s.title,
            artist: s.artist,
            thumbnail: s.thumbnail,
            duration: s.duration,
        }))
    };
    return await fetchApi<ControlActionResponse>(`/ai/${guildId}/confirm_batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
}

export async function getAIAutoQueue(guildId: string): Promise<AIAutoQueueConfig> {
    return await fetchApi<AIAutoQueueConfig>(`/ai/${guildId}/autoqueue`);
}

export async function setAIAutoQueue(guildId: string, cfg: AIAutoQueueConfig): Promise<{ status: string; config?: AIAutoQueueConfig }> {
    return await fetchApi<{ status: string; config?: AIAutoQueueConfig }>(`/ai/${guildId}/autoqueue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfg),
    });
}

export interface GeminiKeyMetadata {
    id: number;
    masked_key: string;
    added_by_user_id: string;
    added_by_username: string;
    added_by_avatar: string | null;
    added_at: number;
}

export interface GeminiKeyHealth {
    is_active: boolean;
    status: 'healthy' | 'quota_exceeded' | 'invalid';
    status_message: string;
    cooldown_remaining_seconds: number;
    total_uses: number;
    last_used_at: number;
}

export type GeminiKeyInfo = GeminiKeyMetadata & GeminiKeyHealth;

export interface GeminiKeysResponse {
    keys: GeminiKeyInfo[];
    total_active: number;
    total_keys: number;
    is_admin: boolean;
}

export async function getGeminiKeys(): Promise<GeminiKeysResponse> {
    return await fetchApi<GeminiKeysResponse>('/ai/keys');
}

export async function contributeGeminiKey(apiKey: string): Promise<{ status: string; message: string }> {
    return await fetchApi<{ status: string; message: string }>('/ai/keys/contribute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: apiKey }),
    });
}

export async function deleteGeminiKey(keyId: number): Promise<{ status: string }> {
    return await fetchApi<{ status: string }>(`/ai/keys/${keyId}`, {
        method: 'DELETE',
    });
}

// ---------------------------------------------------------------------------
// Playlist Preview & Batch Addition API
// ---------------------------------------------------------------------------

export interface PlaylistTrack {
    index: number;
    id: string;
    title: string;
    artist: string;
    duration: number;
    url: string;
    thumbnail: string;
}

export interface PlaylistPreviewResponse {
    title: string;
    uploader: string;
    thumbnail: string;
    total_tracks: number;
    offset?: number;
    has_more?: boolean;
    tracks: PlaylistTrack[];
}

export interface AddPlaylistPayload {
    url?: string;
    title?: string;
    start_index?: number;
    end_index?: number;
    tracks?: Array<{
        url: string;
        title?: string;
        artist?: string;
        thumbnail?: string;
        duration?: number;
    }>;
}

export async function previewPlaylist(
    guildId: string,
    url: string,
    options?: { offset?: number; limit?: number },
): Promise<PlaylistPreviewResponse> {
    return await fetchApi<PlaylistPreviewResponse>(`/playlist/${guildId}/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            url,
            offset: options?.offset ?? 0,
            limit: options?.limit ?? 20,
        }),
    });
}

export async function addPlaylist(
    guildId: string,
    payload: AddPlaylistPayload,
): Promise<{ status: string; added_count: number; playlist_title: string }> {
    return await fetchApi<{ status: string; added_count: number; playlist_title: string }>(`/playlist/${guildId}/add`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
}

// ---------------------------------------------------------------------------
// Server Schedule & Calendar API
// ---------------------------------------------------------------------------

export interface ServerMember {
    id: string;
    name: string;
    avatar: string;
}

export interface ServerChannel {
    id: string;
    name: string;
    type: 'voice' | 'stage';
}

export interface ScheduleEventLocation {
    kind: 'discord' | 'address' | 'link';
    channelId?: string;
    channelName?: string;
    address?: string;
    url?: string;
}

export interface ScheduleEventLink {
    label: string;
    url: string;
}

export interface ScheduleEventRecurrence {
    freq: 'daily' | 'weekly' | 'monthly';
    interval: number;
    weekdays?: number[];
    until?: string | null;
    count?: number | null;
}

export type RsvpStatus = 'accepted' | 'tentative' | 'declined';
export type RsvpScope = 'occurrence' | 'series';

export type EventCategory = 'gaming' | 'food' | 'outdoor' | 'other';

export interface ScheduleEventIdentity {
    id: string;
    guildId: string;
    title: string;
    description: string;
    category?: EventCategory;
    imageUrl?: string | null;
    links: ScheduleEventLink[];
}

export interface ScheduleEventTiming {
    start: string;
    durationMinutes: number;
    recurrence: ScheduleEventRecurrence | null;
    location: ScheduleEventLocation | null;
    createdAt?: number;
    updatedAt?: number;
}

export interface ScheduleEventParticipation {
    organizerId: string;
    organizerName?: string;
    organizerAvatar?: string | null;
    inviteEveryone: boolean;
    inviteeIds: string[];
    seriesResponses: Record<string, RsvpStatus>;
    occurrenceResponses: Record<string, Record<string, RsvpStatus>>;
    cancelledOccurrences: string[];
}

export type ScheduleEvent =
    ScheduleEventIdentity & ScheduleEventTiming & ScheduleEventParticipation;

export interface ScheduleDataResponse {
    events: ScheduleEvent[];
    members: ServerMember[];
    channels: ServerChannel[];
}

export async function getSchedule(guildId: string): Promise<ScheduleDataResponse> {
    return await fetchApi<ScheduleDataResponse>(`/schedule/${guildId}`);
}

export async function createScheduleEvent(guildId: string, eventData: Partial<ScheduleEvent>): Promise<{ status: string; event: ScheduleEvent }> {
    return await fetchApi<{ status: string; event: ScheduleEvent }>(`/schedule/${guildId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventData),
    });
}

export async function updateScheduleEvent(guildId: string, eventId: string, eventData: Partial<ScheduleEvent>): Promise<{ status: string; event: ScheduleEvent }> {
    return await fetchApi<{ status: string; event: ScheduleEvent }>(`/schedule/${guildId}/${eventId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventData),
    });
}

export async function deleteScheduleEvent(guildId: string, eventId: string, occurrence?: string): Promise<{ status: string }> {
    const url = occurrence ? `/schedule/${guildId}/${eventId}?occurrence=${encodeURIComponent(occurrence)}` : `/schedule/${guildId}/${eventId}`;
    return await fetchApi<{ status: string }>(url, {
        method: 'DELETE',
    });
}

export async function respondScheduleEvent(guildId: string, eventId: string, key: string, status: RsvpStatus, scope: RsvpScope): Promise<{ status: string; event: ScheduleEvent }> {
    return await fetchApi<{ status: string; event: ScheduleEvent }>(`/schedule/${guildId}/${eventId}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, status, scope }),
    });
}

export async function getGuildMembers(guildId: string): Promise<{ members: ServerMember[] }> {
    return await fetchApi<{ members: ServerMember[] }>(`/guild/${guildId}/members`);
}

export async function getGuildChannels(guildId: string): Promise<{ channels: ServerChannel[] }> {
    return await fetchApi<{ channels: ServerChannel[] }>(`/guild/${guildId}/channels`);
}
