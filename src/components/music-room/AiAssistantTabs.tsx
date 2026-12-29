import { Check, Music2, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { optimizeSmallThumbnailUrl } from "@/lib/youtube";
import { formatTime } from "@/types/music";
import type { useAiAssistant } from "@/hooks/useAiAssistant";

export type AiController = ReturnType<typeof useAiAssistant>;

function AiThinkingCard() {
  return (
    <div className="ai-thinking-card" role="status" aria-live="polite">
      <div className="ai-thinking-glow-core">
        <div className="ai-thinking-ring ring-1" />
        <div className="ai-thinking-ring ring-2" />
        <div className="ai-thinking-orb">
          <Sparkles size={20} className="ai-thinking-icon" />
        </div>
      </div>
      <div className="ai-thinking-meta">
        <span className="ai-thinking-title">Tuning into your vibe</span>
        <span className="ai-thinking-sub">Curating matches from YouTube Music…</span>
      </div>
      <div className="ai-thinking-bars" aria-hidden="true">
        <span className="ai-wave-bar bar-1" />
        <span className="ai-wave-bar bar-2" />
        <span className="ai-wave-bar bar-3" />
        <span className="ai-wave-bar bar-4" />
        <span className="ai-wave-bar bar-5" />
      </div>
    </div>
  );
}

function AiSuggestionsList({
  ai,
  isVoiceConnected,
  summoned,
}: {
  ai: AiController;
  isVoiceConnected: boolean;
  summoned: boolean;
}) {
  return (
    <div className="ai-suggestions">
      <div className="ai-suggestions-header">
        <span className="ai-suggestions-label">
          {ai.aiSuggestions.length} {ai.aiSuggestions.length === 1 ? "suggestion" : "suggestions"}
        </span>
        <button
          className="ai-add-all-btn"
          onClick={() => {
            void ai.handleAIAddAll();
          }}
          disabled={!isVoiceConnected || ai.aiAddingAll}
        >
          {ai.aiAddingAll ? (
            <span className="ai-btn-inline-pulse">
              <Sparkles size={12} className="ai-btn-thinking-sparkle" /> Adding all…
            </span>
          ) : (
            <>
              <Plus size={12} /> Add all
            </>
          )}
        </button>
      </div>
      <div className="ai-suggestions-list no-scrollbar">
        {ai.aiSuggestions.map((song, i) => {
          const adding = ai.aiAdding.has(song.url);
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
                      const target = e.currentTarget;
                      if (target.src.includes("/maxresdefault.jpg")) {
                        target.src = target.src.replace("/maxresdefault.jpg", "/mqdefault.jpg");
                        return;
                      }
                      target.style.display = "none";
                      if (target.nextElementSibling instanceof HTMLElement)
                        target.nextElementSibling.style.display = "flex";
                    }}
                  />
                ) : null}
                <div
                  className="ai-song-thumb ai-song-thumb-placeholder"
                  style={song.thumbnail ? { display: "none" } : undefined}
                >
                  <Music2 size={14} />
                </div>
              </div>
              <div className="ai-song-info">
                <div className="ai-song-title" title={song.title}>
                  {song.title}
                </div>
                <div className="ai-song-artist" title={song.artist}>
                  {song.artist}
                </div>
              </div>
              <span className="ai-song-duration">{formatTime(song.duration)}</span>
              <button
                aria-label={`Add ${song.title}`}
                className="ai-song-add-btn"
                onClick={() => {
                  void ai.handleAIAddSong(song);
                }}
                disabled={adding || !isVoiceConnected || ai.aiAddingAll}
              >
                {adding ? (
                  <Sparkles size={13} className="ai-btn-thinking-sparkle" />
                ) : (
                  <Plus size={13} />
                )}
              </button>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        className="ai-use-vibe-btn"
        onClick={ai.handleUseSearchVibeForAutoQueue}
        disabled={!summoned}
        title={!summoned ? "Summon bot to voice before enabling Auto-fill" : undefined}
      >
        <Sparkles size={13} />
        <span>Use this vibe for background Auto-fill</span>
      </button>
    </div>
  );
}

export function AiSearchTab({
  ai,
  isVoiceConnected,
  summoned,
}: {
  ai: AiController;
  isVoiceConnected: boolean;
  summoned: boolean;
}) {
  return (
    <>
      <div className="ai-field">
        <label htmlFor="ai-search-prompt-input" className="ai-label">
          Your vibe
        </label>
        <textarea
          id="ai-search-prompt-input"
          className="ai-prompt-textarea"
          rows={2}
          placeholder="e.g. lo-fi chill buổi tối, K-pop sôi động, jazz cà phê..."
          value={ai.aiSearchPrompt}
          onChange={(e) => ai.setAiSearchPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void ai.handleAISuggest();
            }
          }}
          disabled={ai.aiLoading}
        />
      </div>

      <div className="ai-config-row">
        <div className="ai-config-item">
          <label htmlFor="ai-count-input" className="ai-label">
            Songs to preview
          </label>
          <input
            id="ai-count-input"
            type="number"
            className="ai-number-input"
            value={ai.aiCount}
            min={1}
            max={20}
            onChange={(e) => {
              const parsed = Number(e.target.value);
              if (Number.isFinite(parsed)) ai.setAiCount(Math.max(1, Math.min(20, parsed)));
            }}
          />
        </div>
      </div>

      <Button
        id="ai-suggest-btn"
        className={`ai-suggest-btn ${ai.aiLoading ? "is-thinking" : ""}`}
        onClick={() => {
          void ai.handleAISuggest();
        }}
        disabled={ai.aiLoading || !ai.aiSearchPrompt.trim() || !isVoiceConnected}
      >
        {ai.aiLoading ? (
          <span className="ai-btn-thinking-state">
            <Sparkles size={16} className="ai-btn-thinking-sparkle" />
            <span>AI is thinking</span>
            <span className="ai-btn-thinking-dots" aria-hidden="true">
              <span className="ai-dot-pulse dot-1" />
              <span className="ai-dot-pulse dot-2" />
              <span className="ai-dot-pulse dot-3" />
            </span>
          </span>
        ) : (
          <>
            <Sparkles size={15} /> Find songs
          </>
        )}
      </Button>

      {ai.aiError && (
        <p className="ai-error" role="alert">
          {ai.aiError}
        </p>
      )}
      {ai.aiLoading && <AiThinkingCard />}
      {!ai.aiLoading && ai.aiSuggestions.length > 0 && (
        <AiSuggestionsList ai={ai} isVoiceConnected={isVoiceConnected} summoned={summoned} />
      )}
    </>
  );
}

export function AiAutoQueueTab({ ai, summoned }: { ai: AiController; summoned: boolean }) {
  return (
    <>
      <div className="ai-active-vibe-banner">
        <div className="ai-active-vibe-header">
          <span className="ai-active-vibe-title">Current Auto-fill Vibe</span>
          <span className={`ai-outside-indicator ${ai.aiAutoEnabled ? "on" : "off"}`}>
            {ai.aiAutoEnabled ? "ACTIVE" : "PAUSED"}
          </span>
        </div>
        <div className="ai-active-vibe-text">
          {ai.aiConfig?.prompt ? `"${ai.aiConfig.prompt}"` : "No vibe configured yet"}
        </div>
        <div className="ai-active-vibe-meta">
          {ai.aiAutoEnabled
            ? `Automatically adds ${ai.aiCount} songs whenever fewer than ${ai.aiThreshold} songs remain in queue.`
            : "Auto-fill is currently turned off for this server. Switch on below or on the header."}
        </div>
      </div>

      <div className="ai-field">
        <label htmlFor="ai-auto-prompt-input" className="ai-label">
          Edit Auto-fill Vibe
        </label>
        <textarea
          id="ai-auto-prompt-input"
          className="ai-prompt-textarea"
          rows={2}
          placeholder="e.g. lo-fi chill buổi tối, K-pop sôi động, nhạc jazz cà phê..."
          value={ai.formAutoPrompt}
          onChange={(e) => ai.setFormAutoPrompt(e.target.value)}
        />
      </div>

      <div className="ai-config-row">
        <div className="ai-config-item">
          <label htmlFor="ai-auto-count-input" className="ai-label">
            Songs to add per top-up
          </label>
          <input
            id="ai-auto-count-input"
            type="number"
            className="ai-number-input"
            value={ai.formCount}
            min={1}
            max={20}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) ai.setFormCount(Math.max(1, Math.min(20, v)));
            }}
          />
        </div>
        <div className="ai-config-item">
          <label htmlFor="ai-threshold-input" className="ai-label">
            Auto-fill when &lt; songs left
          </label>
          <input
            id="ai-threshold-input"
            type="number"
            className="ai-number-input"
            value={ai.formThreshold}
            min={1}
            max={10}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) ai.setFormThreshold(Math.max(1, Math.min(10, v)));
            }}
          />
        </div>
      </div>

      {!summoned && (
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2">
          <span>
            ⚠️ The bot is not currently in a voice channel. Summon the bot to voice before enabling
            Auto-fill.
          </span>
        </div>
      )}

      <div className="ai-toggle-row">
        <button
          id="ai-auto-toggle"
          role="switch"
          aria-label="Enable Auto-fill when queue runs low"
          aria-checked={ai.formAutoEnabled}
          className={`ai-switch ${ai.formAutoEnabled ? "is-on" : ""}`}
          onClick={() => ai.setFormAutoEnabled(!ai.formAutoEnabled)}
          disabled={!summoned}
          title={!summoned ? "Bot must be summoned to voice first" : undefined}
        >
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
          void ai.handleAISaveConfig(
            ai.formAutoEnabled,
            ai.formAutoPrompt,
            ai.formCount,
            ai.formThreshold,
          );
          ai.closePanel();
        }}
        disabled={!summoned || (ai.formAutoEnabled && !ai.formAutoPrompt.trim())}
        title={!summoned ? "Bot must be summoned to voice first" : undefined}
      >
        <Check size={15} /> Save Auto-fill Settings
      </Button>
    </>
  );
}
