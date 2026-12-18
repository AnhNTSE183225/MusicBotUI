import { useCallback, useEffect, useMemo, useState } from 'react'
import { checkAuth, getGuilds, type DiscordUser, type GuildSession } from '@/lib/api'

function getInitialRoomView(): 'room' | 'schedule' {
  if (typeof window === 'undefined') return 'room'
  const params = new URLSearchParams(window.location.search)
  const v = params.get('view') || params.get('tab')
  return v === 'schedule' ? 'schedule' : 'room'
}

function safeReadLocalStorage(key: string): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage?.getItem?.(key) ?? null
  } catch {
    return null
  }
}

function pickInitialGuild(list: GuildSession[]): GuildSession | null {
  if (!list.length) return null
  const savedId = safeReadLocalStorage('selected_guild_id')
  const matchedSaved = savedId ? list.find((item) => item.id === savedId) : undefined
  const voiceGuild = list.find((item) => Boolean(item.channel_id))
  return matchedSaved || voiceGuild || list[0]
}

function pickNextGuildId(prev: string | null, list: GuildSession[], roomView: 'room' | 'schedule'): string {
  const activeVoice = list.find((item) => Boolean(item.channel_id))
  if (prev && list.some((item) => item.id === prev)) {
    if (roomView === 'room' && activeVoice && activeVoice.id !== prev) {
      try { window.localStorage?.setItem?.('selected_guild_id', activeVoice.id) } catch {}
      return activeVoice.id
    }
    return prev
  }
  if (activeVoice) {
    try { window.localStorage?.setItem?.('selected_guild_id', activeVoice.id) } catch {}
    return activeVoice.id
  }
  const savedId = safeReadLocalStorage('selected_guild_id')
  const matchedSaved = savedId ? list.find((item) => item.id === savedId) : undefined
  return (matchedSaved || list[0]).id
}

export function useRoomSession() {
  const [user, setUser] = useState<DiscordUser | null>(null)
  const [isAuthLoaded, setIsAuthLoaded] = useState(false)
  const [guilds, setGuilds] = useState<GuildSession[]>([])
  const [currentGuildId, setCurrentGuildId] = useState<string | null>(null)
  const [roomView, setRoomView] = useState<'room' | 'schedule'>(getInitialRoomView)
  const [isCheckingVoice, setIsCheckingVoice] = useState(false)
  const [summoned, setSummoned] = useState(false)

  const refreshVoiceStatus = useCallback(async (manual = false) => {
    if (manual) setIsCheckingVoice(true)
    const startTs = Date.now()
    try {
      const g = await getGuilds()
      const list = g.guilds || []
      if (list.length > 0) {
        setGuilds(list)
        setCurrentGuildId((prev) => pickNextGuildId(prev, list, roomView))
        const active = list.find((item) => item.id === (currentGuildId || list[0].id))
        if (active) setSummoned(active.bot_connected)
      } else {
        setCurrentGuildId((prev) => prev ?? null)
        setSummoned(false)
      }
    } catch (e) {
      console.error('Failed to check voice status:', e)
    } finally {
      if (manual) {
        const elapsed = Date.now() - startTs
        if (elapsed < 600) await new Promise((r) => setTimeout(r, 600 - elapsed))
        setIsCheckingVoice(false)
      }
    }
  }, [currentGuildId, roomView])

  const selectGuild = useCallback((id: string) => {
    setCurrentGuildId(id)
    const g = guilds.find((item) => item.id === id)
    if (g) setSummoned(g.bot_connected)
    try { localStorage.setItem('selected_guild_id', id) } catch {}
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href)
        if (url.searchParams.has('guild')) {
          url.searchParams.set('guild', id)
          const newSearch = url.searchParams.toString()
          window.history.replaceState(null, '', url.pathname + (newSearch ? `?${newSearch}` : '') + url.hash)
        }
      } catch {}
    }
  }, [guilds])

  const switchToRoom = useCallback(() => {
    const voiceGuild = guilds.find((g) => Boolean(g.channel_id))
    if (voiceGuild && voiceGuild.id !== currentGuildId) {
      setCurrentGuildId(voiceGuild.id)
      setSummoned(voiceGuild.bot_connected)
      try { localStorage.setItem('selected_guild_id', voiceGuild.id) } catch {}
    }
    setRoomView('room')
  }, [guilds, currentGuildId])

  useEffect(() => {
    let isMounted = true
    const init = async () => {
      const u = await checkAuth()
      if (!isMounted) return
      if (u) {
        setUser(u)
        const g = await getGuilds()
        if (!isMounted) return
        const list = g.guilds || []
        const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
        const urlView = urlParams?.get('view') || urlParams?.get('tab')
        if (list.length > 0) {
          setGuilds(list)
          const voiceGuild = list.find((item) => Boolean(item.channel_id))
          const initial = voiceGuild && urlView !== 'schedule' ? voiceGuild : pickInitialGuild(list)
          if (initial) {
            setCurrentGuildId(initial.id)
            setSummoned(initial.bot_connected)
          }
          if (urlView === 'schedule' || !voiceGuild) setRoomView('schedule')
        } else {
          setCurrentGuildId((prev) => prev ?? null)
          setSummoned(false)
          if (urlView === 'schedule' || list.length === 0) setRoomView('schedule')
        }
      }
      setIsAuthLoaded(true)
    }
    void init()
    return () => { isMounted = false }
  }, [])

  useEffect(() => {
    if (!user) return
    const intervalTime = guilds.length > 0 && currentGuildId ? 12000 : 4000
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      void refreshVoiceStatus()
    }, intervalTime)
    const handleFocus = () => { void refreshVoiceStatus() }
    window.addEventListener('focus', handleFocus)
    return () => {
      clearInterval(interval)
      window.removeEventListener('focus', handleFocus)
    }
  }, [user, guilds.length, currentGuildId, refreshVoiceStatus])

  const currentGuild = useMemo(() => guilds.find((g) => g.id === currentGuildId) || guilds[0], [guilds, currentGuildId])
  const userVoiceGuild = useMemo(() => guilds.find((g) => Boolean(g.channel_id)), [guilds])
  const isVoiceConnected = Boolean(user && (currentGuild?.channel_id || (roomView === 'room' && userVoiceGuild)))

  return {
    user,
    isAuthLoaded,
    guilds,
    currentGuildId,
    currentGuild,
    currentGuildName: currentGuild?.name || 'The Listening Room',
    currentVoiceChannelName: currentGuild?.channel_name || 'voice',
    isGuildAdmin: Boolean(currentGuild?.is_admin),
    isVoiceConnected,
    isLocked: !isAuthLoaded || !user || (!isVoiceConnected && roomView === 'room'),
    roomView,
    setRoomView,
    switchToRoom,
    isCheckingVoice,
    summoned,
    setSummoned,
    refreshVoiceStatus,
    selectGuild,
  }
}
