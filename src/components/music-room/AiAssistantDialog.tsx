import { ArrowUpRight, Check, Key, Loader2, Music2, Plus, Radio, RefreshCw, Sparkles, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { optimizeSmallThumbnailUrl } from '@/lib/youtube'
import { ThemeCardAccent } from '@/components/themes/ThemeDecorations'
import type { ThemeId } from '@/lib/theme'
import { formatTime } from '@/types/music'
import type { useAiAssistant } from '@/hooks/useAiAssistant'

type AiController = ReturnType<typeof useAiAssistant>

function AiSearchTab({ ai, isVoiceConnected, summoned }: { ai: AiController; isVoiceConnected: boolean; summoned: boolean }) {
  return (
    <>
      <div className="ai-field">
        <label htmlFor="ai-search-prompt-input" className="ai-label">Your vibe</label>
        <textarea
          id="ai-search-prompt-input"
          className="ai-prompt-textarea"
          rows={2}
          placeholder="e.g. lo-fi chill buổi tối, K-pop sôi động, jazz cà phê..."
          value={ai.aiSearchPrompt}
          onChange={(e) => ai.setAiSearchPrompt(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void ai.handleAISuggest() } }}
          disabled={ai.aiLoading}
        />
      </div>

      <div className="ai-config-row">
        <div className="ai-config-item">
          <label htmlFor="ai-count-input" className="ai-label">Songs to preview</label>
          <input
            id="ai-count-input"
            type="number"
            className="ai-number-input"
            value={ai.aiCount}
            min={1}
            max={20}
            onChange={(e) => {
              const parsed = Number(e.target.value)
              if (Number.isFinite(parsed)) ai.setAiCount(Math.max(1, Math.min(20, parsed)))
            }}
          />
        </div>
      </div>

      <Button id="ai-suggest-btn" className={`ai-suggest-btn ${ai.aiLoading ? 'is-thinking' : ''}`} onClick={() => { void ai.handleAISuggest() }} disabled={ai.aiLoading || !ai.aiSearchPrompt.trim() || !isVoiceConnected}>
        {ai.aiLoading ? (
          <span className="ai-btn-thinking-state">
            <Sparkles size={16} className="ai-btn-thinking-sparkle" />
            <span>AI is thinking</span>
            <span className="ai-btn-thinking-dots" aria-hidden="true">
              <span className="ai-dot-pulse dot-1" /><span className="ai-dot-pulse dot-2" /><span className="ai-dot-pulse dot-3" />
            </span>
          </span>
        ) : (
          <><Sparkles size={15} /> Find songs</>
        )}
      </Button>

      {ai.aiError && <p className="ai-error" role="alert">{ai.aiError}</p>}

      {ai.aiLoading && (
        <div className="ai-thinking-card" role="status" aria-live="polite">
          <div className="ai-thinking-glow-core">
            <div className="ai-thinking-ring ring-1" />
            <div className="ai-thinking-ring ring-2" />
            <div className="ai-thinking-orb"><Sparkles size={20} className="ai-thinking-icon" /></div>
          </div>
          <div className="ai-thinking-meta">
            <span className="ai-thinking-title">Tuning into your vibe</span>
            <span className="ai-thinking-sub">Curating matches from YouTube Music…</span>
          </div>
          <div className="ai-thinking-bars" aria-hidden="true">
            <span className="ai-wave-bar bar-1" /><span className="ai-wave-bar bar-2" /><span className="ai-wave-bar bar-3" /><span className="ai-wave-bar bar-4" /><span className="ai-wave-bar bar-5" />
          </div>
        </div>
      )}

      {!ai.aiLoading && ai.aiSuggestions.length > 0 && (
        <div className="ai-suggestions">
          <div className="ai-suggestions-header">
            <span className="ai-suggestions-label">{ai.aiSuggestions.length} suggestions</span>
            <button className="ai-add-all-btn" onClick={() => { void ai.handleAIAddAll() }} disabled={!isVoiceConnected || ai.aiAddingAll}>
              {ai.aiAddingAll ? (
                <span className="ai-btn-inline-pulse"><Sparkles size={12} className="ai-btn-thinking-sparkle" /> Adding all…</span>
              ) : (
                <><Plus size={12} /> Add all</>
              )}
            </button>
          </div>
          <div className="ai-suggestions-list no-scrollbar">
            {ai.aiSuggestions.map((song, i) => {
              const adding = ai.aiAdding.has(song.url)
              return (
                <div key={`${song.url}-${i}`} className="ai-song-row">
                  <div className="ai-song-thumb-wrapper">
                    {song.thumbnail ? (
                      <img
                        src={optimizeSmallThumbnailUrl(song.thumbnail)}
                        alt=""
                        className="ai-song-thumb"
                        loading="lazy"
                        onError={(e) => {
                          const target = e.currentTarget
                          if (target.src.includes('/maxresdefault.jpg')) {
                            target.src = target.src.replace('/maxresdefault.jpg', '/mqdefault.jpg')
                            return
                          }
                          target.style.display = 'none'
                          if (target.nextElementSibling instanceof HTMLElement) target.nextElementSibling.style.display = 'flex'
                        }}
                      />
                    ) : null}
                    <div className="ai-song-thumb ai-song-thumb-placeholder" style={song.thumbnail ? { display: 'none' } : undefined}>
                      <Music2 size={14} />
                    </div>
                  </div>
                  <div className="ai-song-info">
                    <div className="ai-song-title" title={song.title}>{song.title}</div>
                    <div className="ai-song-artist" title={song.artist}>{song.artist}</div>
                  </div>
                  <span className="ai-song-duration">{formatTime(song.duration)}</span>
                  <button aria-label={`Add ${song.title}`} className="ai-song-add-btn" onClick={() => { void ai.handleAIAddSong(song) }} disabled={adding || !isVoiceConnected || ai.aiAddingAll}>
                    {adding ? <Sparkles size={13} className="ai-btn-thinking-sparkle" /> : <Plus size={13} />}
                  </button>
                </div>
              )
            })}
          </div>
          <button type="button" className="ai-use-vibe-btn" onClick={ai.handleUseSearchVibeForAutoQueue} disabled={!summoned} title={!summoned ? 'Summon bot to voice before enabling Auto-fill' : undefined}>
            <Sparkles size={13} /><span>Use this vibe for background Auto-fill</span>
          </button>
        </div>
      )}
    </>
  )
}

function AiAutoQueueTab({ ai, summoned }: { ai: AiController; summoned: boolean }) {
  return (
    <>
      <div className="ai-active-vibe-banner">
        <div className="ai-active-vibe-header">
          <span className="ai-active-vibe-title">Current Auto-fill Vibe</span>
          <span className={`ai-outside-indicator ${ai.aiAutoEnabled ? 'on' : 'off'}`}>{ai.aiAutoEnabled ? 'ACTIVE' : 'PAUSED'}</span>
        </div>
        <div className="ai-active-vibe-text">{ai.aiConfig?.prompt ? `"${ai.aiConfig.prompt}"` : 'No vibe configured yet'}</div>
        <div className="ai-active-vibe-meta">
          {ai.aiAutoEnabled
            ? `Automatically adds ${ai.aiCount} songs whenever fewer than ${ai.aiThreshold} songs remain in queue.`
            : 'Auto-fill is currently turned off for this server. Switch on below or on the header.'}
        </div>
      </div>

      <div className="ai-field">
        <label htmlFor="ai-auto-prompt-input" className="ai-label">Edit Auto-fill Vibe</label>
        <textarea id="ai-auto-prompt-input" className="ai-prompt-textarea" rows={2} placeholder="e.g. lo-fi chill buổi tối, K-pop sôi động, nhạc jazz cà phê..." value={ai.formAutoPrompt} onChange={(e) => ai.setFormAutoPrompt(e.target.value)} />
      </div>

      <div className="ai-config-row">
        <div className="ai-config-item">
          <label htmlFor="ai-auto-count-input" className="ai-label">Songs to add per top-up</label>
          <input id="ai-auto-count-input" type="number" className="ai-number-input" value={ai.formCount} min={1} max={20} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) ai.setFormCount(Math.max(1, Math.min(20, v))) }} />
        </div>
        <div className="ai-config-item">
          <label htmlFor="ai-threshold-input" className="ai-label">Auto-fill when &lt; songs left</label>
          <input id="ai-threshold-input" type="number" className="ai-number-input" value={ai.formThreshold} min={1} max={10} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) ai.setFormThreshold(Math.max(1, Math.min(10, v))) }} />
        </div>
      </div>

      {!summoned && (
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2">
          <span>⚠️ The bot is not currently in a voice channel. Summon the bot to voice before enabling Auto-fill.</span>
        </div>
      )}

      <div className="ai-toggle-row">
        <button id="ai-auto-toggle" role="switch" aria-label="Enable Auto-fill when queue runs low" aria-checked={ai.formAutoEnabled} className={`ai-switch ${ai.formAutoEnabled ? 'is-on' : ''}`} onClick={() => ai.setFormAutoEnabled(!ai.formAutoEnabled)} disabled={!summoned} title={!summoned ? 'Bot must be summoned to voice first' : undefined}>
          <span className="ai-switch-thumb" />
        </button>
        <span className="ai-toggle-label">
          Enable Auto-fill when queue runs low
          {ai.formAutoEnabled && <span className="ai-on-pill">ON</span>}
        </span>
      </div>

      <Button
        id="ai-save-autoqueue-btn"
        className="ai-suggest-btn"
        onClick={() => {
          void ai.handleAISaveConfig(ai.formAutoEnabled, ai.formAutoPrompt, ai.formCount, ai.formThreshold)
          ai.closePanel()
        }}
        disabled={!summoned || (ai.formAutoEnabled && !ai.formAutoPrompt.trim())}
        title={!summoned ? 'Bot must be summoned to voice first' : undefined}
      >
        <Check size={15} /> Save Auto-fill Settings
      </Button>
    </>
  )
}

function AiKeyPoolTab({ ai }: { ai: AiController }) {
  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/5 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2"><Key size={16} className="text-primary" /><span className="font-semibold text-sm">Community Gemini Pool</span></div>
          <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${ai.activeKeysCount > 0 ? 'bg-primary/15 text-primary border border-primary/25' : 'bg-amber-500/15 text-amber-400 border border-amber-500/25'}`}>
            {ai.activeKeysCount} Healthy / {ai.totalKeysCount} Total
          </span>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          MusicBỏTúi operates 100% free! You can support the server by contributing your free Gemini API key from Google AI Studio. Keys are automatically rotated and failover to prevent rate limits.
        </p>
        <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary font-medium hover:underline self-start pt-0.5">
          Get your free Gemini Key from Google AI Studio <ArrowUpRight size={12} />
        </a>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-medium text-foreground">Contribute a Free Gemini Key</label>
        <div className="flex gap-2">
          <Input type="password" placeholder="Paste your Gemini API key (e.g. AIzaSy...)" value={ai.newKeyInput} onChange={(e) => ai.setNewKeyInput(e.target.value)} disabled={ai.keySubmitting} className="font-mono text-xs" />
          <Button size="sm" onClick={() => { void ai.handleContributeKey() }} disabled={ai.keySubmitting || !ai.newKeyInput.trim()} className="shrink-0">
            {ai.keySubmitting ? <><Loader2 size={14} className="animate-spin mr-1" /> Verifying...</> : <><Check size={14} className="mr-1" /> Verify &amp; Add</>}
          </Button>
        </div>
        {ai.keySubmitError && <p className="text-xs text-destructive font-medium">{ai.keySubmitError}</p>}
        {ai.keySubmitSuccess && <p className="text-xs text-primary font-medium">{ai.keySubmitSuccess}</p>}
      </div>

      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span>Contributed Keys</span>
          <button type="button" onClick={() => { void ai.fetchKeys() }} className="hover:text-foreground inline-flex items-center gap-1 transition-colors"><RefreshCw size={11} /> Refresh</button>
        </div>
        <div className="max-h-[220px] overflow-y-auto space-y-2 pr-1">
          {ai.geminiKeys.length === 0 ? (
            <div className="text-center py-6 text-xs text-muted-foreground border border-dashed border-white/10 rounded-xl">
              No community keys yet. Be the first to contribute a free key!
            </div>
          ) : (
            ai.geminiKeys.map((k) => {
              let dotClass = 'bg-rose-400'
              if (k.status === 'healthy') {
                dotClass = 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]'
              } else if (k.status === 'quota_exceeded') {
                dotClass = 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]'
              }
              return (
              <div key={k.id} className="p-2.5 rounded-lg border border-white/10 bg-white/5 flex items-center justify-between text-xs gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-foreground">{k.masked_key}</span>
                      <span className="text-[10px] text-muted-foreground">by {k.added_by_username}</span>
                    </div>
                    <div className="text-[10px] text-muted-foreground flex items-center gap-2">
                      <span>Used: {k.total_uses} times</span>
                      {k.status === 'quota_exceeded' && (
                        <span className="text-amber-400 font-medium">
                          {k.cooldown_remaining_seconds > 0 ? `Quota full · Resets in ${Math.ceil(k.cooldown_remaining_seconds / 60)}m` : 'Cooling down'}
                        </span>
                      )}
                      {k.status === 'invalid' && <span className="text-rose-400 font-medium">Invalid or Revoked</span>}
                    </div>
                  </div>
                </div>
                {ai.isKeyAdmin && (
                  <button type="button" onClick={() => { void ai.handleDeleteKey(k.id) }} aria-label="Delete key" className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors">
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}

export interface AiAssistantDialogProps {
  ai: AiController
  isVoiceConnected: boolean
  theme?: ThemeId
  summoned: boolean
}

function getAiPanelDescription(tab: AiController['aiPanelTab']): string {
  switch (tab) {
    case 'search':
      return 'Describe a vibe to preview and curate songs. Nothing is queued automatically.'
    case 'autoqueue':
      return 'Configure automatic queue replenishment when songs run low during playback.'
    case 'keys':
      return 'Contribute and view shared Gemini API keys to keep AI recommendations fast and resilient.'
  }
}

export function AiAssistantDialog({ ai, isVoiceConnected, theme = 'emerald', summoned }: AiAssistantDialogProps) {
  const description = getAiPanelDescription(ai.aiPanelTab)

  return (
    <Dialog open={ai.aiPanelOpen} onOpenChange={(open) => { if (!open) ai.closePanel() }}>
      <DialogContent className="ai-panel glass-surface" aria-labelledby="ai-panel-title">
        <ThemeCardAccent theme={theme} variant="modal" />
        <DialogHeader>
          <DialogTitle id="ai-panel-title" className="ai-panel-title"><Sparkles size={18} className="text-primary" />AI Music Assistant</DialogTitle>
          <DialogDescription className="ai-panel-desc">{description}</DialogDescription>
        </DialogHeader>

        <div className="ai-modal-tabs">
          <button type="button" className={`ai-modal-tab ${ai.aiPanelTab === 'search' ? 'is-active' : ''}`} onClick={() => ai.setAiPanelTab('search')}>
            <Sparkles size={13} className="shrink-0" /><span>Search &amp; Preview</span>
          </button>
          <button type="button" className={`ai-modal-tab ${ai.aiPanelTab === 'autoqueue' ? 'is-active' : ''}`} onClick={() => ai.setAiPanelTab('autoqueue')}>
            <Radio size={13} className="shrink-0" /><span>Auto-fill Rules</span>
            {ai.aiAutoEnabled && <span className="ai-modal-tab-badge">ON</span>}
          </button>
          <button type="button" className={`ai-modal-tab ${ai.aiPanelTab === 'keys' ? 'is-active' : ''}`} onClick={() => { ai.setAiPanelTab('keys'); void ai.fetchKeys() }}>
            <Key size={13} className="shrink-0" /><span>Key Pool</span>
            <span className={`ai-modal-tab-badge ${ai.activeKeysCount > 0 ? '' : 'text-amber-400 bg-amber-500/20'}`}>{ai.activeKeysCount}</span>
          </button>
        </div>

        {ai.aiPanelTab === 'search' && (
          <AiSearchTab ai={ai} isVoiceConnected={isVoiceConnected} summoned={summoned} />
        )}
        {ai.aiPanelTab === 'autoqueue' && (
          <AiAutoQueueTab ai={ai} summoned={summoned} />
        )}
        {ai.aiPanelTab === 'keys' && (
          <AiKeyPoolTab ai={ai} />
        )}
      </DialogContent>
    </Dialog>
  )
}
