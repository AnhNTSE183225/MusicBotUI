import { useCallback, useEffect, useMemo, useState } from 'react'
import { checkAuth, getGuilds, type DiscordUser, type GuildSession } from '@/lib/api'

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

function pickNextGuildId(prev: string | null, list: GuildSession[]): string {
  const activeVoice = list.find((item) => Boolean(item.channel_id))
  if (prev && list.some((item) => item.id === prev)) {
    if (activeVoice && activeVoice.id !== prev) {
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
        setCurrentGuildId((prev) => pickNextGuildId(prev, list))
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
  }, [currentGuildId])

  const selectGuild = useCallback((id: string) => {
    setCurrentGuildId(id)
    const g = guilds.find((item) => item.id === id)
    if (g) setSummoned(g.bot_connected)
    try { localStorage.setItem('selected_guild_id', id) } catch {}
  }, [guilds])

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
        if (list.length > 0) {
          setGuilds(list)
          const voiceGuild = list.find((item) => Boolean(item.channel_id))
          const initial = voiceGuild || pickInitialGuild(list)
          if (initial) {
            setCurrentGuildId(initial.id)
            setSummoned(initial.bot_connected)
          }
        } else {
          setCurrentGuildId((prev) => prev ?? null)
          setSummoned(false)
        }
      }
      setIsAuthLoaded(true)
    }
    void init()
    return () => { isMounted = false }
  }, [])

  useEffect(() => {
    if (!user) return
    const isConnected = Boolean(guilds.find((g) => g.id === currentGuildId)?.channel_id || guilds.some((g) => Boolean(g.channel_id)))
    // Poll faster (~5s) while in listen-in mode so joining voice auto-unlocks smoothly without reload
    let intervalTime = 5000
    if (!currentGuildId) {
      intervalTime = 4000
    } else if (isConnected) {
      intervalTime = 12000
    }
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
  }, [user, guilds, currentGuildId, refreshVoiceStatus])

  const currentGuild = useMemo(() => guilds.find((g) => g.id === currentGuildId) || guilds[0], [guilds, currentGuildId])
  const userVoiceGuild = useMemo(() => guilds.find((g) => Boolean(g.channel_id)), [guilds])
  const isVoiceConnected = Boolean(user && (currentGuild?.channel_id || userVoiceGuild))
  const isSignedOut = isAuthLoaded && !user
  const isListenIn = Boolean(isAuthLoaded && user && !isVoiceConnected)

  return {
    user,
    isAuthLoaded,
    guilds,
    currentGuildId,
    currentGuild,
    currentGuildName: currentGuild?.name || 'The Listening Room',
    currentVoiceChannelName: currentGuild?.channel_name || 'voice',
    currentBotChannelName: currentGuild?.bot_channel_name || null,
    currentListenerCount: currentGuild?.listener_count || 0,
    isGuildAdmin: Boolean(currentGuild?.is_admin),
    isVoiceConnected,
    isSignedOut,
    isListenIn,
    isLocked: !isAuthLoaded || !user,
    isCheckingVoice,
    summoned,
    setSummoned,
    refreshVoiceStatus,
    selectGuild,
  }
}
