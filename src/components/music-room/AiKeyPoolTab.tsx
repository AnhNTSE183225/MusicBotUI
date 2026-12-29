import { ArrowUpRight, Check, Key, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AiController } from "@/components/music-room/AiAssistantTabs";

export function AiKeyPoolTab({ ai }: { ai: AiController }) {
  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/5 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Key size={16} className="text-primary" />
            <span className="font-semibold text-sm">Community Gemini Pool</span>
          </div>
          <span
            className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${ai.activeKeysCount > 0 ? "bg-primary/15 text-primary border border-primary/25" : "bg-amber-500/15 text-amber-400 border border-amber-500/25"}`}
          >
            {ai.activeKeysCount} Healthy / {ai.totalKeysCount} Total
          </span>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          MusicBỏTúi operates 100% free! You can support the server by contributing your free Gemini
          API key from Google AI Studio. Keys are automatically rotated and failover to prevent rate
          limits.
        </p>
        <a
          href="https://aistudio.google.com/app/apikey"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-primary font-medium hover:underline self-start pt-0.5"
        >
          Get your free Gemini Key from Google AI Studio <ArrowUpRight size={12} />
        </a>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-medium text-foreground">Contribute a Free Gemini Key</label>
        <div className="flex gap-2">
          <Input
            type="password"
            placeholder="Paste your Gemini API key (e.g. AIzaSy...)"
            value={ai.newKeyInput}
            onChange={(e) => ai.setNewKeyInput(e.target.value)}
            disabled={ai.keySubmitting}
            className="font-mono text-xs"
          />
          <Button
            size="sm"
            onClick={() => {
              void ai.handleContributeKey();
            }}
            disabled={ai.keySubmitting || !ai.newKeyInput.trim()}
            className="shrink-0"
          >
            {ai.keySubmitting ? (
              <>
                <Loader2 size={14} className="animate-spin mr-1" /> Verifying...
              </>
            ) : (
              <>
                <Check size={14} className="mr-1" /> Verify &amp; Add
              </>
            )}
          </Button>
        </div>
        {ai.keySubmitError && (
          <p className="text-xs text-destructive font-medium">{ai.keySubmitError}</p>
        )}
        {ai.keySubmitSuccess && (
          <p className="text-xs text-primary font-medium">{ai.keySubmitSuccess}</p>
        )}
      </div>

      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span>Contributed Keys</span>
          <button
            type="button"
            onClick={() => {
              void ai.fetchKeys();
            }}
            className="hover:text-foreground inline-flex items-center gap-1 transition-colors"
          >
            <RefreshCw size={11} /> Refresh
          </button>
        </div>
        <div className="max-h-[220px] overflow-y-auto space-y-2 pr-1">
          {ai.geminiKeys.length === 0 ? (
            <div className="text-center py-6 text-xs text-muted-foreground border border-dashed border-white/10 rounded-xl">
              No community keys yet. Be the first to contribute a free key!
            </div>
          ) : (
            ai.geminiKeys.map((k) => {
              let dotClass = "bg-rose-400";
              if (k.status === "healthy") {
                dotClass = "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]";
              } else if (k.status === "quota_exceeded") {
                dotClass = "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]";
              }
              return (
                <div
                  key={k.id}
                  className="p-2.5 rounded-lg border border-white/10 bg-white/5 flex items-center justify-between text-xs gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-foreground">
                          {k.masked_key}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          by {k.added_by_username}
                        </span>
                      </div>
                      <div className="text-[10px] text-muted-foreground flex items-center gap-2">
                        <span>Used: {k.total_uses} times</span>
                        {k.status === "quota_exceeded" && (
                          <span className="text-amber-400 font-medium">
                            {k.cooldown_remaining_seconds > 0
                              ? `Quota full · Resets in ${Math.ceil(k.cooldown_remaining_seconds / 60)}m`
                              : "Cooling down"}
                          </span>
                        )}
                        {k.status === "invalid" && (
                          <span className="text-rose-400 font-medium">Invalid or Revoked</span>
                        )}
                      </div>
                    </div>
                  </div>
                  {ai.isKeyAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        void ai.handleDeleteKey(k.id);
                      }}
                      aria-label="Delete key"
                      className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
