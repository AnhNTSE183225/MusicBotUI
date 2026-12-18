import { useCallback, useEffect, useRef, useState } from 'react'
import {
  aiConfirmBatch,
  aiConfirmSong,
  aiSuggest,
  contributeGeminiKey,
  deleteGeminiKey,
  getAIAutoQueue,
  getGeminiKeys,
  setAIAutoQueue,
  type AIAutoQueueConfig,
  type AISong,
  type DiscordUser,
  type GeminiKeyInfo,
} from '@/lib/api'
import { mergeAiConfigFromSse } from '@/hooks/useQueueStream'
import { getErrorMessage, resolveDiscordAvatarUrl } from '@/types/music'

export type AiPanelTab = 'search' | 'autoqueue' | 'keys'

interface UseAiAssistantOptions {
  currentGuildId: string | null
  user: DiscordUser | null
  isVoiceConnected: boolean
  summoned: boolean
  setNotice: (msg: string) => void
}

export function useAiAssistant({
  currentGuildId,
  user,
  isVoiceConnected,
  summoned,
  setNotice,
}: UseAiAssistantOptions) {
  const [aiPanelOpen, setAiPanelOpen] = useState(false)
  const [aiPanelTab, setAiPanelTab] = useState<AiPanelTab>('search')
  const [aiSearchPrompt, setAiSearchPrompt] = useState('')
  const [aiAutoPrompt, setAiAutoPrompt] = useState('')
  const [aiCount, setAiCount] = useState(5)
  const [aiThreshold, setAiThreshold] = useState(2)
  const [aiAutoEnabled, setAiAutoEnabled] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiAdding, setAiAdding] = useState<Set<string>>(new Set())
  const [aiAddingAll, setAiAddingAll] = useState(false)
  const [aiSuggestions, setAiSuggestions] = useState<AISong[]>([])
  const [aiError, setAiError] = useState('')
  const [aiConfig, setAiConfig] = useState<AIAutoQueueConfig | null>(null)

  const [formAutoEnabled, setFormAutoEnabled] = useState(false)
  const [formAutoPrompt, setFormAutoPrompt] = useState('')
  const [formCount, setFormCount] = useState(5)
  const [formThreshold, setFormThreshold] = useState(2)
  // Mirrors the latest committed or in-flight AI config so openPanel never copies stale closure values
  const latestAiConfigRef = useRef({ enabled: false, prompt: '', count: 5, threshold: 2 })

  const [geminiKeys, setGeminiKeys] = useState<GeminiKeyInfo[]>([])
  const [activeKeysCount, setActiveKeysCount] = useState(0)
  const [totalKeysCount, setTotalKeysCount] = useState(0)
  const [isKeyAdmin, setIsKeyAdmin] = useState(false)
  const [newKeyInput, setNewKeyInput] = useState('')
  const [keySubmitting, setKeySubmitting] = useState(false)
  const [keySubmitError, setKeySubmitError] = useState('')
  const [keySubmitSuccess, setKeySubmitSuccess] = useState('')

  const openPanel = useCallback((tab: AiPanelTab) => {
    const latest = latestAiConfigRef.current
    setAiPanelTab(tab)
    setFormAutoEnabled(latest.enabled)
    setFormAutoPrompt(latest.prompt)
    setFormCount(latest.count || 5)
    setFormThreshold(latest.threshold || 2)
    setAiPanelOpen(true)
  }, [])

  const closePanel = useCallback(() => {
    setAiPanelOpen(false)
    setAiError('')
  }, [])

  // Load AI Auto-Queue config when guild changes
  useEffect(() => {
    if (!currentGuildId || !user) return
    let cancelled = false
    void getAIAutoQueue(currentGuildId)
      .then((cfg) => {
        if (cancelled) return
        const nextPrompt = cfg.prompt || ''
        const nextCount = cfg.count ?? 5
        const nextThreshold = cfg.threshold ?? 2
        const nextEnabled = cfg.enabled ?? false
        latestAiConfigRef.current = {
          enabled: nextEnabled,
          prompt: nextPrompt,
          count: nextCount,
          threshold: nextThreshold,
        }
        setAiConfig(cfg)
        setAiAutoPrompt(nextPrompt)
        setAiCount(nextCount)
        setAiThreshold(nextThreshold)
        setAiAutoEnabled(nextEnabled)
        setFormAutoPrompt((prev) => prev || nextPrompt)
        setFormCount((prev) => (prev === 5 && cfg.count !== undefined ? cfg.count : prev))
        setFormThreshold((prev) => (prev === 2 && cfg.threshold !== undefined ? cfg.threshold : prev))
        setAiSuggestions([])
        setAiError('')
      })
      .catch(() => {
        if (cancelled) return
        latestAiConfigRef.current = { enabled: false, prompt: '', count: 5, threshold: 2 }
        setAiConfig(null)
        setAiAutoPrompt('')
        setAiCount(5)
        setAiThreshold(2)
        setAiAutoEnabled(false)
        setAiSuggestions([])
      })
    return () => { cancelled = true }
  }, [currentGuildId, user])

  const fetchKeys = useCallback(async () => {
    try {
      const data = await getGeminiKeys()
      setGeminiKeys(data.keys || [])
      setActiveKeysCount(data.total_active || 0)
      setTotalKeysCount(data.total_keys || 0)
      setIsKeyAdmin(data.is_admin || false)
    } catch (err: unknown) {
      console.warn('Could not fetch Gemini keys:', err)
    }
  }, [])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    const loadKeys = async () => {
      try {
        const data = await getGeminiKeys()
        if (cancelled) return
        setGeminiKeys(data.keys || [])
        setActiveKeysCount(data.total_active || 0)
        setTotalKeysCount(data.total_keys || 0)
        setIsKeyAdmin(data.is_admin || false)
      } catch (err: unknown) {
        console.warn('Could not fetch Gemini keys:', err)
      }
    }
    void loadKeys()
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      void loadKeys()
    }, 30000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [user])

  const applySseAiState = useCallback(
    (enabled: boolean, prompt?: string | null, setByName?: string | null, setByAvatar?: string | null) => {
      latestAiConfigRef.current = {
        ...latestAiConfigRef.current,
        enabled,
        ...(prompt !== undefined && prompt !== null ? { prompt } : {}),
      }
      setAiAutoEnabled(enabled)
      setAiConfig((prev) => mergeAiConfigFromSse(prev, enabled, prompt, setByName, setByAvatar, user))
    },
    [user],
  )

  const disableAiOnDisconnect = useCallback(() => {
    latestAiConfigRef.current = { ...latestAiConfigRef.current, enabled: false }
    setAiAutoEnabled(false)
    setAiConfig((prev) => (prev ? { ...prev, enabled: false } : prev))
  }, [])

  const handleAISuggest = useCallback(async () => {
    if (!aiSearchPrompt.trim() || !currentGuildId || !isVoiceConnected) return
    setAiLoading(true)
    setAiError('')
    setAiSuggestions([])
    try {
      const res = await aiSuggest(currentGuildId, aiSearchPrompt.trim(), aiCount)
      setAiSuggestions((res.songs || []).slice(0, Math.max(1, aiCount)))
    } catch (err: unknown) {
      setAiError(getErrorMessage(err, 'AI service unavailable. Check GEMINI_API_KEY.'))
    } finally {
      setAiLoading(false)
    }
  }, [aiSearchPrompt, aiCount, currentGuildId, isVoiceConnected])

  const handleAIAddSong = useCallback(async (song: AISong) => {
    if (!currentGuildId || !isVoiceConnected) return
    setAiAdding((prev) => new Set(prev).add(song.url))
    try {
      await aiConfirmSong(currentGuildId, song)
      setNotice(`Added: ${song.title}`)
      setAiSuggestions((prev) => prev.filter((s) => s.url !== song.url))
    } catch (err: unknown) {
      setNotice(getErrorMessage(err, 'Failed to add song'))
    } finally {
      setAiAdding((prev) => { const next = new Set(prev); next.delete(song.url); return next })
    }
  }, [currentGuildId, isVoiceConnected, setNotice])

  const handleAIAddAll = useCallback(async () => {
    if (!currentGuildId || !isVoiceConnected || !aiSuggestions.length || aiAddingAll) return
    const toAdd = [...aiSuggestions]
    setAiAddingAll(true)
    try {
      const res = await aiConfirmBatch(currentGuildId, toAdd)
      setAiSuggestions([])
      setNotice(`Added ${res?.added_count ?? toAdd.length} AI songs to queue`)
    } catch {
      let added = 0
      for (const song of toAdd) {
        try { await aiConfirmSong(currentGuildId, song); added++ } catch {}
      }
      setAiSuggestions([])
      setNotice(`Added ${added} AI songs to queue`)
    } finally {
      setAiAddingAll(false)
    }
  }, [currentGuildId, isVoiceConnected, aiSuggestions, aiAddingAll, setNotice])

  const handleAISaveConfig = useCallback(async (
    enabled: boolean,
    overridePrompt?: string,
    overrideCount?: number,
    overrideThreshold?: number,
  ) => {
    if (!currentGuildId || !isVoiceConnected) return
    if (!summoned) {
      setNotice('Bot must join a voice channel before enabling Auto-fill.')
      return
    }
    const targetPrompt = (overridePrompt !== undefined ? overridePrompt : aiAutoPrompt).trim()
    const targetCount = overrideCount !== undefined ? overrideCount : aiCount
    const targetThreshold = overrideThreshold !== undefined ? overrideThreshold : aiThreshold
    const cfg: AIAutoQueueConfig = { enabled, prompt: targetPrompt, count: targetCount, threshold: targetThreshold }
    try {
      const res = await setAIAutoQueue(currentGuildId, cfg)
      const updatedConfig: AIAutoQueueConfig = res?.config ?? {
        ...cfg,
        set_by_name: user?.global_name || user?.username || 'You',
        set_by_avatar: resolveDiscordAvatarUrl(user),
      }
      latestAiConfigRef.current = {
        enabled,
        prompt: targetPrompt,
        count: targetCount,
        threshold: targetThreshold,
      }
      setAiConfig(updatedConfig)
      setAiAutoEnabled(enabled)
      setAiAutoPrompt(targetPrompt)
      if (overrideCount !== undefined) setAiCount(targetCount)
      if (overrideThreshold !== undefined) setAiThreshold(targetThreshold)
      setFormAutoEnabled(enabled)
      setFormAutoPrompt(targetPrompt)
      if (overrideCount !== undefined) setFormCount(targetCount)
      if (overrideThreshold !== undefined) setFormThreshold(targetThreshold)
      setNotice(enabled ? `AI Auto-Queue enabled ("${targetPrompt || 'Active'}")` : 'AI Auto-Queue disabled')
    } catch (err: unknown) {
      setNotice(getErrorMessage(err, 'Failed to update AI config'))
    }
  }, [currentGuildId, isVoiceConnected, summoned, aiAutoPrompt, aiCount, aiThreshold, user, setNotice])

  const handleUseSearchVibeForAutoQueue = useCallback(() => {
    const trimmed = aiSearchPrompt.trim()
    if (!trimmed) return
    setAiAutoPrompt(trimmed)
    setFormAutoPrompt(trimmed)
    void handleAISaveConfig(true, trimmed)
    setNotice(`Auto-fill vibe updated to: "${trimmed}" (Auto-fill is ON)`)
  }, [aiSearchPrompt, handleAISaveConfig, setNotice])

  const handleContributeKey = useCallback(async () => {
    const rawKey = newKeyInput.trim()
    if (!rawKey) return
    setKeySubmitting(true)
    setKeySubmitError('')
    setKeySubmitSuccess('')
    try {
      const res = await contributeGeminiKey(rawKey)
      setKeySubmitSuccess(res.message || 'Key added successfully!')
      setNewKeyInput('')
      await fetchKeys()
      setNotice(res.message || 'Gemini API Key added to the pool!')
    } catch (err: unknown) {
      setKeySubmitError(getErrorMessage(err, 'Key validation failed. Ensure the key is active in Google AI Studio.'))
    } finally {
      setKeySubmitting(false)
    }
  }, [newKeyInput, fetchKeys, setNotice])

  const handleDeleteKey = useCallback(async (keyId: number) => {
    try {
      await deleteGeminiKey(keyId)
      await fetchKeys()
      setNotice('API Key removed from pool')
    } catch (err: unknown) {
      setNotice(getErrorMessage(err, 'Failed to remove key'))
    }
  }, [fetchKeys, setNotice])

  return {
    aiPanelOpen, aiPanelTab, setAiPanelTab, openPanel, closePanel,
    aiSearchPrompt, setAiSearchPrompt, aiAutoPrompt, aiCount, setAiCount, aiThreshold,
    aiAutoEnabled, aiLoading, aiAdding, aiAddingAll, aiSuggestions, aiError, aiConfig,
    formAutoEnabled, setFormAutoEnabled, formAutoPrompt, setFormAutoPrompt,
    formCount, setFormCount, formThreshold, setFormThreshold,
    geminiKeys, activeKeysCount, totalKeysCount, isKeyAdmin,
    newKeyInput, setNewKeyInput, keySubmitting, keySubmitError, keySubmitSuccess,
    fetchKeys, applySseAiState, disableAiOnDisconnect,
    handleAISuggest, handleAIAddSong, handleAIAddAll, handleAISaveConfig,
    handleUseSearchVibeForAutoQueue, handleContributeKey, handleDeleteKey,
  }
}
