import { useEffect, useRef, useState } from 'react'
import {
  getStreamUrl,
  type AIAutoQueueConfig,
  type DiscordUser,
  type PlaybackStatus,
  type QueueSong,
  type QueueStateResponse,
} from '@/lib/api'
import {
  EMPTY_VOTES,
  mapSongToTrack,
  resolveDiscordAvatarUrl,
  type Track,
  type VoteCounts,
} from '@/types/music'

interface LegacySseExtension {
  stopped?: boolean
  playing?: boolean
  paused?: boolean
}

type SsePayload = Partial<QueueStateResponse> & LegacySseExtension

interface ParsedSsePlayback {
  status: PlaybackStatus
  current: Track | null
  playing: boolean
  stopped: boolean
  position: number
  volume?: number
  loop?: boolean
  botConnected?: boolean
}

interface ParsedSseQueueAndAi {
  aiAutoEnabled?: boolean
  aiPrompt?: string | null
  aiSetByName?: string | null
  aiSetByAvatar?: string | null
  votes: Partial<VoteCounts>
  queueIndex?: number
  playbackError: string | null
  queue: Track[]
}

type ParsedSseState = ParsedSsePlayback & ParsedSseQueueAndAi

function resolveStatusFromSse(state: SsePayload): PlaybackStatus {
  if (state.status) return state.status
  if (state.bot_connected === false) return 'disconnected'
  if (state.current && !state.stopped) {
    return state.is_paused || state.paused ? 'paused' : 'playing'
  }
  return 'idle'
}

function normalizeSseVolume(raw: number): number {
  if ((raw <= 1.0 && raw > 0) || raw === 0 || raw === 1) {
    return Math.round(raw * 100)
  }
  return raw
}

function extractVotes(state: SsePayload): Partial<VoteCounts> {
  return {
    ...(state.skip_votes !== undefined ? { skip: state.skip_votes } : {}),
    ...(state.skip_votes_required !== undefined ? { skipRequired: state.skip_votes_required } : {}),
    ...(state.pause_votes !== undefined ? { pause: state.pause_votes } : {}),
    ...(state.pause_votes_required !== undefined ? { pauseRequired: state.pause_votes_required } : {}),
    ...(state.resume_votes !== undefined ? { resume: state.resume_votes } : {}),
    ...(state.resume_votes_required !== undefined ? { resumeRequired: state.resume_votes_required } : {}),
    ...(state.stop_votes !== undefined ? { stop: state.stop_votes } : {}),
    ...(state.stop_votes_required !== undefined ? { stopRequired: state.stop_votes_required } : {}),
  }
}

function parseSseSnapshot(rawJson: string): ParsedSseState | null {
  const parsed: unknown = JSON.parse(rawJson)
  if (typeof parsed !== 'object' || parsed === null) return null
  const state = parsed as SsePayload
  const status = resolveStatusFromSse(state)
  const isPlaying = status === 'playing'
  const isTrackActive = isPlaying || status === 'paused' || status === 'loading'

  let current: Track | null = null
  let position = 0
  if (state.current && isTrackActive) {
    current = mapSongToTrack(state.current, state.current.queue_id || 'current')
    const rawPos = typeof state.position === 'number' ? state.position : 0
    const dur = state.current.duration || 0
    position = dur > 0 ? Math.min(rawPos, dur) : rawPos
  }

  const queue: Track[] = Array.isArray(state.queue)
    ? state.queue.map((q: QueueSong, i: number) => mapSongToTrack(q, q.queue_id || `q-${i}`, i))
    : []

  const playbackError = typeof state.playback_error === 'string' && state.playback_error.trim()
    ? state.playback_error.trim()
    : null

  return {
    status,
    current,
    playing: isPlaying,
    stopped: !current,
    position,
    volume: state.volume !== undefined ? normalizeSseVolume(state.volume) : undefined,
    loop: state.loop !== undefined ? Boolean(state.loop) : undefined,
    botConnected: state.bot_connected !== undefined ? Boolean(state.bot_connected) : undefined,
    aiAutoEnabled: state.ai_auto_enabled !== undefined ? Boolean(state.ai_auto_enabled) : undefined,
    aiPrompt: state.ai_prompt,
    aiSetByName: state.ai_set_by_name,
    aiSetByAvatar: state.ai_set_by_avatar,
    votes: extractVotes(state),
    queueIndex: state.queue_index,
    playbackError,
    queue,
  }
}

export function mergeAiConfigFromSse(
  prev: AIAutoQueueConfig | null,
  enabled: boolean,
  prompt: string | null | undefined,
  setByName: string | null | undefined,
  setByAvatar: string | null | undefined,
  user: DiscordUser | null,
): AIAutoQueueConfig {
  const base = prev || { enabled: false, prompt: '', count: 5, threshold: 2 }
  const resolvedName = setByName && setByName !== 'User'
    ? setByName
    : base.set_by_name && base.set_by_name !== 'User'
      ? base.set_by_name
      : user?.global_name || user?.username || base.set_by_name
  const resolvedAvatar = setByAvatar !== undefined && setByAvatar !== null
    ? setByAvatar
    : base.set_by_avatar || resolveDiscordAvatarUrl(user)

  return {
    ...base,
    enabled,
    prompt: prompt !== undefined && prompt !== null ? prompt : base.prompt,
    set_by_name: resolvedName,
    set_by_avatar: resolvedAvatar,
  }
}

interface UseQueueStreamOptions {
  currentGuildId: string | null
  user: DiscordUser | null
  onBotConnectedChange: (connected: boolean) => void
  onAiAutoStateChange: (enabled: boolean, prompt?: string | null, setByName?: string | null, setByAvatar?: string | null) => void
  onPlayingStarted: () => void
}

export function useQueueStream({
  currentGuildId,
  user,
  onBotConnectedChange,
  onAiAutoStateChange,
  onPlayingStarted,
}: UseQueueStreamOptions) {
  const [current, setCurrent] = useState<Track | null>(null)
  const [queue, setQueue] = useState<Track[]>([])
  const [playbackStatus, setPlaybackStatus] = useState<PlaybackStatus>('disconnected')
  const [playing, setPlaying] = useState(false)
  const [stopped, setStopped] = useState(true)
  const [loop, setLoop] = useState(false)
  const [volume, setVolume] = useState(75)
  const [position, setPosition] = useState(0)
  const [votes, setVotes] = useState<VoteCounts>(EMPTY_VOTES)
  const [queueIndex, setQueueIndex] = useState(-1)
  const [serverPlaybackError, setServerPlaybackError] = useState<string | null>(null)
  const [dismissedServerError, setDismissedServerError] = useState<string | null>(null)
  const syncRef = useRef<{ basePos: number; syncTime: number }>({ basePos: 0, syncTime: 0 })

  const callbacksRef = useRef({ onBotConnectedChange, onAiAutoStateChange, onPlayingStarted })
  useEffect(() => {
    callbacksRef.current = { onBotConnectedChange, onAiAutoStateChange, onPlayingStarted }
  }, [onBotConnectedChange, onAiAutoStateChange, onPlayingStarted])

  // Position ticker paused while tab is hidden (mobile battery efficiency)
  useEffect(() => {
    if (!playing || stopped) return
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      const elapsed = (performance.now() - syncRef.current.syncTime) / 1000
      const nextPos = syncRef.current.basePos + elapsed
      setPosition(current?.duration && current.duration > 0 ? Math.min(nextPos, current.duration) : nextPos)
    }, 100)
    return () => clearInterval(timer)
  }, [playing, stopped, current?.duration])

  // Visibility-gated SSE connection with exponential backoff + jitter
  useEffect(() => {
    if (!currentGuildId || !user) return
    let eventSource: EventSource | null = null
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null
    let retryDelayMs = 3000
    let isMounted = true

    const teardown = () => {
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout)
        reconnectTimeout = null
      }
      if (eventSource) {
        eventSource.close()
        eventSource = null
      }
    }

    const applySnapshot = (snap: ParsedSseState) => {
      setPlaybackStatus(snap.status)
      setCurrent(snap.current)
      setStopped(snap.stopped)
      setPlaying(snap.playing)
      syncRef.current = { basePos: snap.position, syncTime: performance.now() }
      setPosition(snap.position)
      if (snap.volume !== undefined) setVolume(snap.volume)
      if (snap.loop !== undefined) setLoop(snap.loop)
      if (snap.botConnected !== undefined) callbacksRef.current.onBotConnectedChange(snap.botConnected)
      if (snap.aiAutoEnabled !== undefined) {
        callbacksRef.current.onAiAutoStateChange(snap.aiAutoEnabled, snap.aiPrompt, snap.aiSetByName, snap.aiSetByAvatar)
      }
      if (Object.keys(snap.votes).length > 0) setVotes((prev) => ({ ...prev, ...snap.votes }))
      if (snap.queueIndex !== undefined) setQueueIndex(snap.queueIndex)
      if (snap.playing) callbacksRef.current.onPlayingStarted()
      setServerPlaybackError(snap.playbackError)
      if (!snap.playbackError) setDismissedServerError(null)
      setQueue(snap.queue)
    }

    const scheduleReconnect = () => {
      if (!isMounted || (typeof document !== 'undefined' && document.hidden)) return
      const jitter = Math.floor(Math.random() * 500)
      reconnectTimeout = setTimeout(() => { void connect() }, retryDelayMs + jitter)
      retryDelayMs = Math.min(retryDelayMs * 2, 60000)
    }

    const connect = async () => {
      if (!isMounted || (typeof document !== 'undefined' && document.hidden)) return
      teardown()
      try {
        const streamUrl = await getStreamUrl(currentGuildId)
        if (!isMounted || (typeof document !== 'undefined' && document.hidden)) return
        eventSource = new EventSource(streamUrl)
        eventSource.onmessage = (event) => {
          retryDelayMs = 3000
          try {
            const snap = parseSseSnapshot(String(event.data))
            if (snap) applySnapshot(snap)
          } catch (err) {
            console.warn('SSE parse error:', err)
          }
        }
        eventSource.onerror = () => {
          teardown()
          scheduleReconnect()
        }
      } catch {
        scheduleReconnect()
      }
    }

    const handleVisibilityChange = () => {
      if (document.hidden) teardown()
      else {
        retryDelayMs = 3000
        void connect()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pagehide', teardown)
    void connect()

    return () => {
      isMounted = false
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pagehide', teardown)
      teardown()
    }
  }, [currentGuildId, user])

  const anchorSyncPosition = (pos: number) => {
    syncRef.current = { basePos: pos, syncTime: performance.now() }
  }

  return {
    current,
    queue,
    playbackStatus,
    playing,
    stopped,
    loop,
    volume,
    setVolume,
    position,
    votes,
    queueIndex,
    serverPlaybackError,
    dismissedServerError,
    setDismissedServerError,
    anchorSyncPosition,
  }
}
