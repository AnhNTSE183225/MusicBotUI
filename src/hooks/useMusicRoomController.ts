import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  addSong,
  controlClear,
  controlJoin,
  controlLoop,
  controlPause,
  controlRemove,
  controlResume,
  controlSkip,
  controlSkipTo,
  controlStop,
  controlVolume,
} from '@/lib/api'
import { stripPlaylistFromUrl } from '@/lib/youtube'
import { usePatchNotesReadState } from '@/data/patchNotes'
import { countPendingInvites, useScheduleStore } from '@/lib/schedule'
import { useRoomSession } from '@/hooks/useRoomSession'
import { useQueueStream } from '@/hooks/useQueueStream'
import { useLyricsSync } from '@/hooks/useLyricsSync'
import { useAiAssistant } from '@/hooks/useAiAssistant'
import { useDragDropYouTube } from '@/hooks/useDragDropYouTube'
import { useYoutubeCookiesStatus } from '@/hooks/useYoutubeCookiesStatus'
import { getErrorMessage, idleTrack, resolveDiscordAvatarUrl } from '@/types/music'

export const SCHEDULE_TEMPORARILY_DISABLED = true
const ITEMS_PER_PAGE = 10

function usePlaybackControls({
  currentGuildId,
  isVoiceConnected,
  isGuildAdmin,
  playing,
  position,
  volume,
  setVolume,
  setSummoned,
  setNotice,
  setTrackError,
  anchorSyncPosition,
}: {
  currentGuildId: string | null
  isVoiceConnected: boolean
  isGuildAdmin: boolean
  playing: boolean
  position: number
  volume: number
  setVolume: (v: number) => void
  setSummoned: (v: boolean) => void
  setNotice: (m: string) => void
  setTrackError: (e: string | null) => void
  anchorSyncPosition: (pos: number) => void
}) {
  const [query, setQuery] = useState('')
  const [inFlightCount, setInFlightCount] = useState(0)
  const submitQueueRef = useRef<Array<{ guildId: string; url: string }>>([])
  const dispatchingRef = useRef(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  const handleSummon = useCallback(async () => {
    if (!currentGuildId || !isVoiceConnected) return
    try { await controlJoin(currentGuildId); setSummoned(true) } catch { setNotice('Failed to join channel') }
  }, [currentGuildId, isVoiceConnected, setSummoned, setNotice])

  const handleSkip = useCallback(async () => {
    if (!currentGuildId || !isVoiceConnected) return
    try { await controlSkip(currentGuildId) } catch (e: unknown) { setNotice(getErrorMessage(e, 'Action failed')) }
  }, [currentGuildId, isVoiceConnected, setNotice])

  const handleStop = useCallback(async () => {
    if (!currentGuildId || !isVoiceConnected) return
    try { await controlStop(currentGuildId) } catch (e: unknown) { setNotice(getErrorMessage(e, 'Action failed')) }
  }, [currentGuildId, isVoiceConnected, setNotice])

  const handleTogglePlay = useCallback(async () => {
    if (!currentGuildId || !isVoiceConnected) return
    try {
      if (playing) await controlPause(currentGuildId)
      else { anchorSyncPosition(position); await controlResume(currentGuildId) }
    } catch (e: unknown) { setNotice(getErrorMessage(e, 'Action failed')) }
  }, [currentGuildId, isVoiceConnected, playing, position, anchorSyncPosition, setNotice])

  const handleLoop = useCallback(async () => {
    if (!currentGuildId || !isVoiceConnected) return
    try { await controlLoop(currentGuildId) } catch (e: unknown) { setNotice(getErrorMessage(e, 'Action failed')) }
  }, [currentGuildId, isVoiceConnected, setNotice])

  const handleVolume = useCallback(async (val: number) => {
    if (!currentGuildId || !isVoiceConnected) return
    if (!isGuildAdmin) { setNotice('Only server administrators can change the master volume'); return }
    const prev = volume
    setVolume(val)
    try { await controlVolume(currentGuildId, val) } catch (e: unknown) {
      setVolume(prev)
      setNotice(getErrorMessage(e, 'Only server administrators can change the master volume'))
    }
  }, [currentGuildId, isVoiceConnected, isGuildAdmin, volume, setVolume, setNotice])

  const drainSubmitQueue = useCallback(async () => {
    if (dispatchingRef.current) return
    dispatchingRef.current = true
    try {
      while (submitQueueRef.current.length > 0) {
        const nextItem = submitQueueRef.current.shift()
        if (!nextItem) break
        try {
          const res = await addSong(nextItem.guildId, nextItem.url)
          if (mountedRef.current) {
            setNotice(
              res?.position
                ? `Queued (#${res.position}) · Processing in background`
                : 'Added to queue',
            )
          }
        } catch (e: unknown) {
          if (mountedRef.current) {
            const msg = getErrorMessage(e, 'Video is unavailable or failed to add song')
            setTrackError(msg)
            setNotice(msg)
          }
        } finally {
          if (mountedRef.current) {
            setInFlightCount((prev) => Math.max(0, prev - 1))
          }
        }
      }
    } finally {
      dispatchingRef.current = false
    }
  }, [setNotice, setTrackError])

  const queueSongUrl = useCallback((rawUrl: string): boolean => {
    const trimmed = rawUrl.trim()
    if (!trimmed) return false
    if (!currentGuildId) { setNotice('Please select a server first'); return false }
    if (!isVoiceConnected) { setNotice('Join a voice channel to play music'); return false }
    submitQueueRef.current.push({ guildId: currentGuildId, url: stripPlaylistFromUrl(trimmed) })
    setInFlightCount((prev) => prev + 1)
    setTrackError(null)
    void drainSubmitQueue()
    return true
  }, [currentGuildId, isVoiceConnected, setNotice, setTrackError, drainSubmitQueue])

  const handleAddSong = useCallback((e: FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return
    if (queueSongUrl(query)) setQuery('')
  }, [query, queueSongUrl])

  const handleSkipTo = useCallback(async (index: number, queueId?: string) => {
    if (!currentGuildId || !isVoiceConnected) return
    setTrackError(null)
    try { await controlSkipTo(currentGuildId, index + 1, queueId) } catch (e: unknown) {
      const msg = getErrorMessage(e, 'Track is unavailable or failed to play')
      setTrackError(msg)
      setNotice(msg)
    }
  }, [currentGuildId, isVoiceConnected, setTrackError, setNotice])

  const handleRemove = useCallback(async (index: number, queueId?: string) => {
    if (!currentGuildId || !isVoiceConnected) return
    try { await controlRemove(currentGuildId, index + 1, queueId) } catch (e: unknown) { setNotice(getErrorMessage(e, 'Action failed')) }
  }, [currentGuildId, isVoiceConnected, setNotice])

  const handleClearQueue = useCallback(async () => {
    if (!currentGuildId) return
    try { await controlClear(currentGuildId); setNotice('Queue cleared') } catch (e: unknown) { setNotice(getErrorMessage(e, 'Failed to clear queue')) }
  }, [currentGuildId, setNotice])

  return {
    query, setQuery, inFlightCount,
    handleSummon, handleSkip, handleStop, handleTogglePlay, handleLoop, handleVolume,
    queueSongUrl, handleAddSong, handleSkipTo, handleRemove, handleClearQueue,
  }
}

export function useMusicRoomController() {
  const session = useRoomSession()
  const [notice, setNotice] = useState('')
  const [dialog, setDialog] = useState<'connection' | 'help' | 'contribution' | null>(null)
  const [trackError, setTrackError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'queue' | 'lyrics'>('queue')
  const [pageOverride, setPageOverride] = useState<{ queueIndex: number; page: number } | null>(null)
  const [patchNotesOpen, setPatchNotesOpen] = useState(false)
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false)
  const [playlistModalInitialUrl, setPlaylistModalInitialUrl] = useState('')
  const queuePanelRef = useRef<HTMLDivElement | null>(null)
  const { unreadCount } = usePatchNotesReadState()

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 3000)
    return () => clearTimeout(timer)
  }, [notice])

  const ai = useAiAssistant({
    currentGuildId: session.currentGuildId,
    user: session.user,
    isVoiceConnected: session.isVoiceConnected,
    summoned: session.summoned,
    setNotice,
  })

  const youtubeCookies = useYoutubeCookiesStatus(session.user)

  const handleSetDialog = useCallback((next: 'connection' | 'help' | 'contribution' | null) => {
    setDialog(next)
    if (next === 'connection') {
      void youtubeCookies.refresh()
    }
  }, [youtubeCookies.refresh])

  const handleBotConnectedChange = useCallback((connected: boolean) => {
    session.setSummoned(connected)
    if (!connected) ai.disableAiOnDisconnect()
  }, [session.setSummoned, ai.disableAiOnDisconnect])

  const stream = useQueueStream({
    currentGuildId: session.currentGuildId,
    user: session.user,
    onBotConnectedChange: handleBotConnectedChange,
    onAiAutoStateChange: ai.applySseAiState,
    onPlayingStarted: useCallback(() => { setTrackError(null) }, []),
  })

  const lyricsState = useLyricsSync({
    currentGuildId: session.currentGuildId,
    current: stream.current,
    stopped: stream.stopped,
    position: stream.position,
    activeTab,
  })

  const controls = usePlaybackControls({
    currentGuildId: session.currentGuildId,
    isVoiceConnected: session.isVoiceConnected,
    isGuildAdmin: session.isGuildAdmin,
    playing: stream.playing,
    position: stream.position,
    volume: stream.volume,
    setVolume: stream.setVolume,
    setSummoned: session.setSummoned,
    setNotice,
    setTrackError,
    anchorSyncPosition: stream.anchorSyncPosition,
  })

  const isDraggingOver = useDragDropYouTube(
    session.roomView === 'room',
    useCallback((url: string) => { void controls.queueSongUrl(url) }, [controls.queueSongUrl]),
    useCallback(() => { setNotice('Please drop a valid YouTube or YouTube Music link') }, []),
  )

  const { events: scheduleEvents, members: scheduleMembers } = useScheduleStore(SCHEDULE_TEMPORARILY_DISABLED ? null : session.currentGuildId)
  const pendingInvites = useMemo(() => countPendingInvites(scheduleEvents, session.user?.id || '', scheduleMembers), [scheduleEvents, session.user?.id, scheduleMembers])

  const processingCount = useMemo(
    () =>
      controls.inFlightCount +
      stream.queue.filter((t) => t.status === 'pending' || t.status === 'loading').length,
    [controls.inFlightCount, stream.queue],
  )
  const totalSeconds = useMemo(() => stream.queue.reduce((sum, t) => sum + t.duration, 0), [stream.queue])
  const totalPages = Math.ceil(stream.queue.length / ITEMS_PER_PAGE) || 1
  const currentPage = pageOverride && pageOverride.queueIndex === stream.queueIndex
    ? pageOverride.page
    : (stream.queueIndex >= 0 ? Math.floor(stream.queueIndex / ITEMS_PER_PAGE) + 1 : 1)
  const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages)
  const paginatedQueue = useMemo(() => stream.queue.slice((validCurrentPage - 1) * ITEMS_PER_PAGE, validCurrentPage * ITEMS_PER_PAGE), [stream.queue, validCurrentPage])

  const handleTabChange = (tab: 'queue' | 'lyrics') => {
    setActiveTab(tab)
    if (tab === 'lyrics' && !lyricsState.lyrics && !lyricsState.lyricsLoading && stream.current && !stream.stopped) {
      void lyricsState.fetchLyrics(false)
    }
  }

  const toggleLyrics = () => {
    const next = activeTab === 'lyrics' ? 'queue' : 'lyrics'
    handleTabChange(next)
    if (next === 'lyrics' && typeof window !== 'undefined' && window.innerWidth <= 740) {
      queuePanelRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }

  const dismissTrackError = () => {
    setTrackError(null)
    if (stream.serverPlaybackError) stream.setDismissedServerError(stream.serverPlaybackError)
  }

  const toggleAutoQueue = () => {
    if (!ai.aiConfig?.prompt && !ai.aiAutoEnabled) ai.openPanel('autoqueue')
    else void ai.handleAISaveConfig(!ai.aiAutoEnabled)
  }

  const onTogglePlaySync = useCallback(() => { void controls.handleTogglePlay() }, [controls.handleTogglePlay])
  const onSkipToSync = useCallback((idx: number, queueId?: string) => { void controls.handleSkipTo(idx, queueId) }, [controls.handleSkipTo])
  const onRemoveSync = useCallback((idx: number, queueId?: string) => { void controls.handleRemove(idx, queueId) }, [controls.handleRemove])
  const onClearQueueSync = useCallback(() => { void controls.handleClearQueue() }, [controls.handleClearQueue])

  return {
    session, ai, stream, lyricsState, controls, youtubeCookies,
    notice, setNotice, dialog, setDialog: handleSetDialog, activeTab, handleTabChange, toggleLyrics,
    patchNotesOpen, setPatchNotesOpen, playlistModalOpen, setPlaylistModalOpen,
    playlistModalInitialUrl, setPlaylistModalInitialUrl, queuePanelRef, unreadCount,
    isDraggingOver, pendingInvites, processingCount, totalSeconds, totalPages, validCurrentPage, paginatedQueue,
    displayCurrent: stream.current || idleTrack,
    activeTrackError: trackError || (stream.serverPlaybackError && stream.serverPlaybackError !== stream.dismissedServerError ? stream.serverPlaybackError : null),
    autoQueueDisplayPrompt: (ai.aiConfig?.prompt || ai.aiAutoPrompt || '').trim(),
    autoQueueAuthorName: (ai.aiConfig?.set_by_name && ai.aiConfig.set_by_name !== 'User') ? ai.aiConfig.set_by_name : (session.user?.global_name || session.user?.username || 'Admin'),
    autoQueueAuthorAvatar: ai.aiConfig?.set_by_avatar || resolveDiscordAvatarUrl(session.user),
    setPageOverride, dismissTrackError, toggleAutoQueue,
    onTogglePlaySync, onSkipToSync, onRemoveSync, onClearQueueSync,
  }
}

export type MusicRoomController = ReturnType<typeof useMusicRoomController>
