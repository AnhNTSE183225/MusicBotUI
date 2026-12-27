import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getStreamUrl,
  type AIAutoQueueConfig,
  type DiscordUser,
  type PlaybackStatus,
  type QueueSong,
  type QueueStateResponse,
  type VoiceListener,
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
  botChannelName?: string | null
  listenerCount?: number
  listeners?: VoiceListener[]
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

function extractListenerSnapshot(state: SsePayload) {
  return {
    botConnected: state.bot_connected !== undefined ? Boolean(state.bot_connected) : undefined,
    botChannelName: state.bot_channel_name !== undefined ? state.bot_channel_name : undefined,
    listenerCount: typeof state.listener_count === 'number' ? state.listener_count : undefined,
    listeners: Array.isArray(state.listeners) ? state.listeners : undefined,
  }
}

function extractCurrentTrackSnapshot(state: SsePayload, isTrackActive: boolean): { current: Track | null; position: number } {
  if (!state.current || !isTrackActive) return { current: null, position: 0 }
  const current = mapSongToTrack(state.current, state.current.queue_id || 'current')
  const rawPos = typeof state.position === 'number' ? state.position : 0
  const dur = state.current.duration || 0
  return { current, position: dur > 0 ? Math.min(rawPos, dur) : rawPos }
}

function extractPlaybackError(state: SsePayload): string | null {
  return typeof state.playback_error === 'string' && state.playback_error.trim()
    ? state.playback_error.trim()
    : null
}

function parseSseSnapshot(rawJson: string): ParsedSseState | null {
  const parsed: unknown = JSON.parse(rawJson)
  if (typeof parsed !== 'object' || parsed === null) return null
  const state = parsed as SsePayload
  const status = resolveStatusFromSse(state)
  const isPlaying = status === 'playing'
  const isTrackActive = isPlaying || status === 'paused' || status === 'loading'
  const { current, position } = extractCurrentTrackSnapshot(state, isTrackActive)
  const queue: Track[] = Array.isArray(state.queue)
    ? state.queue.map((q: QueueSong, i: number) => mapSongToTrack(q, q.queue_id || `q-${i}`, i))
    : []

  return {
    status,
    current,
    playing: isPlaying,
    stopped: !current,
    position,
    volume: state.volume !== undefined ? normalizeSseVolume(state.volume) : undefined,
    loop: state.loop !== undefined ? Boolean(state.loop) : undefined,
    ...extractListenerSnapshot(state),
    aiAutoEnabled: state.ai_auto_enabled !== undefined ? Boolean(state.ai_auto_enabled) : undefined,
    aiPrompt: state.ai_prompt,
    aiSetByName: state.ai_set_by_name,
    aiSetByAvatar: state.ai_set_by_avatar,
    votes: extractVotes(state),
    queueIndex: state.queue_index,
    playbackError: extractPlaybackError(state),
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
  let resolvedName = user?.global_name || user?.username || base.set_by_name
  if (setByName && setByName !== 'User') {
    resolvedName = setByName
  } else if (base.set_by_name && base.set_by_name !== 'User') {
    resolvedName = base.set_by_name
  }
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

function sameTrack(a: Track, b: Track): boolean {
  return (
    a.id === b.id &&
    a.queueId === b.queueId &&
    a.status === b.status &&
    a.title === b.title &&
    a.artist === b.artist &&
    a.image === b.image &&
    a.duration === b.duration &&
    a.requestedBy === b.requestedBy &&
    a.requestedAvatar === b.requestedAvatar &&
    a.originalIndex === b.originalIndex &&
    a.error === b.error
  )
}

function sameQueue(a: Track[], b: Track[]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (!sameTrack(a[i], b[i])) return false
  }
  return true
}

function sameVotes(a: VoteCounts, next: Partial<VoteCounts>): boolean {
  for (const key of Object.keys(next) as Array<keyof VoteCounts>) {
    if (next[key] !== undefined && a[key] !== next[key]) return false
  }
  return true
}

function sameListeners(a: VoiceListener[], b: VoiceListener[]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i]?.id !== b[i]?.id || a[i]?.name !== b[i]?.name || a[i]?.avatar !== b[i]?.avatar) {
      return false
    }
  }
  return true
}

export type PositionListener = (pos: number) => void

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
  const [botChannelName, setBotChannelName] = useState<string | null>(null)
  const [listenerCount, setListenerCount] = useState(0)
  const [listeners, setListeners] = useState<VoiceListener[]>([])
  const [serverPlaybackError, setServerPlaybackError] = useState<string | null>(null)
  const [dismissedServerError, setDismissedServerError] = useState<string | null>(null)
  const syncRef = useRef<{ basePos: number; syncTime: number; duration: number; active: boolean }>({
    basePos: 0,
    syncTime: 0,
    duration: 0,
    active: false,
  })
  const positionListenersRef = useRef<Set<PositionListener>>(new Set())

  const getExactPosition = useCallback(() => {
    const s = syncRef.current
    if (!s.active) return s.basePos
    const elapsed = (performance.now() - s.syncTime) / 1000
    const nextPos = s.basePos + Math.max(0, elapsed)
    return s.duration > 0 ? Math.min(nextPos, s.duration) : nextPos
  }, [])

  const subscribePosition = useCallback((listener: PositionListener) => {
    positionListenersRef.current.add(listener)
    return () => {
      positionListenersRef.current.delete(listener)
    }
  }, [])

  const emitPosition = useCallback((pos: number) => {
    for (const listener of positionListenersRef.current) {
      listener(pos)
    }
  }, [])

  const callbacksRef = useRef({ onBotConnectedChange, onAiAutoStateChange, onPlayingStarted })
  useEffect(() => {
    callbacksRef.current = { onBotConnectedChange, onAiAutoStateChange, onPlayingStarted }
  }, [onBotConnectedChange, onAiAutoStateChange, onPlayingStarted])

  // Display clock state ticks at 1 Hz (integer seconds only); smooth bars/lyrics use getExactPosition()
  useEffect(() => {
    syncRef.current.active = playing && !stopped
    syncRef.current.duration = current?.duration || 0
    if (!playing || stopped) return
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      const nextPos = getExactPosition()
      const nextSec = Math.floor(nextPos)
      setPosition((prev) => (Math.floor(prev) === nextSec ? prev : nextSec))
      emitPosition(nextPos)
    }, 250)
    return () => clearInterval(timer)
  }, [playing, stopped, current?.duration, getExactPosition, emitPosition])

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
      setCurrent((prev) => {
        if (!prev && !snap.current) return prev
        if (prev && snap.current && sameTrack(prev, snap.current)) return prev
        return snap.current
      })
      setStopped(snap.stopped)
      setPlaying(snap.playing)
      syncRef.current = {
        basePos: snap.position,
        syncTime: performance.now(),
        duration: snap.current?.duration || 0,
        active: snap.playing && !snap.stopped,
      }
      setPosition((prev) => (Math.floor(prev) === Math.floor(snap.position) && !snap.stopped && snap.playing ? prev : snap.position))
      emitPosition(snap.position)
      if (snap.volume !== undefined) setVolume(snap.volume)
      if (snap.loop !== undefined) setLoop(snap.loop)
      if (snap.botConnected !== undefined) callbacksRef.current.onBotConnectedChange(snap.botConnected)
      if (snap.botChannelName !== undefined) setBotChannelName(snap.botChannelName)
      if (snap.listenerCount !== undefined) setListenerCount(snap.listenerCount)
      if (snap.listeners !== undefined) {
        setListeners((prev) => (sameListeners(prev, snap.listeners!) ? prev : snap.listeners!))
      }
      if (snap.aiAutoEnabled !== undefined) {
        callbacksRef.current.onAiAutoStateChange(snap.aiAutoEnabled, snap.aiPrompt, snap.aiSetByName, snap.aiSetByAvatar)
      }
      if (Object.keys(snap.votes).length > 0) {
        setVotes((prev) => (sameVotes(prev, snap.votes) ? prev : { ...prev, ...snap.votes }))
      }
      if (snap.queueIndex !== undefined) setQueueIndex(snap.queueIndex)
      if (snap.playing) callbacksRef.current.onPlayingStarted()
      setServerPlaybackError(snap.playbackError)
      if (!snap.playbackError) setDismissedServerError(null)
      setQueue((prev) => (sameQueue(prev, snap.queue) ? prev : snap.queue))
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

  const anchorSyncPosition = useCallback((pos: number) => {
    syncRef.current = { ...syncRef.current, basePos: pos, syncTime: performance.now() }
    emitPosition(pos)
  }, [emitPosition])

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
    getExactPosition,
    subscribePosition,
    votes,
    queueIndex,
    botChannelName,
    listenerCount,
    listeners,
    serverPlaybackError,
    dismissedServerError,
    setDismissedServerError,
    anchorSyncPosition,
  }
}
