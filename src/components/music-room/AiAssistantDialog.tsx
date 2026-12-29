import { Key, Radio, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AiAutoQueueTab,
  AiSearchTab,
  type AiController,
} from "@/components/music-room/AiAssistantTabs";
import { AiKeyPoolTab } from "@/components/music-room/AiKeyPoolTab";
import { ThemeCardAccent } from "@/components/themes/ThemeDecorations";
import type { ThemeId } from "@/lib/theme";

interface AiAssistantDialogProps {
  ai: AiController;
  isVoiceConnected: boolean;
  theme?: ThemeId;
  summoned: boolean;
}

function getAiPanelDescription(tab: AiController["aiPanelTab"]): string {
  switch (tab) {
    case "search":
      return "Describe a vibe to preview and curate songs. Nothing is queued automatically.";
    case "autoqueue":
      return "Configure automatic queue replenishment when songs run low during playback.";
    case "keys":
      return "Contribute and view shared Gemini API keys to keep AI recommendations fast and resilient.";
    default:
      return "";
  }
}

export function AiAssistantDialog({
  ai,
  isVoiceConnected,
  theme = "emerald",
  summoned,
}: AiAssistantDialogProps) {
  const description = getAiPanelDescription(ai.aiPanelTab);

  return (
    <Dialog
      open={ai.aiPanelOpen}
      onOpenChange={(open) => {
        if (!open) ai.closePanel();
      }}
    >
      <DialogContent className="ai-panel glass-surface" aria-labelledby="ai-panel-title">
        <ThemeCardAccent theme={theme} variant="modal" />
        <DialogHeader>
          <DialogTitle id="ai-panel-title" className="ai-panel-title">
            <Sparkles size={18} className="text-primary" />
            AI Music Assistant
          </DialogTitle>
          <DialogDescription className="ai-panel-desc">{description}</DialogDescription>
        </DialogHeader>

        <div className="ai-modal-tabs">
          <button
            type="button"
            className={`ai-modal-tab ${ai.aiPanelTab === "search" ? "is-active" : ""}`}
            onClick={() => ai.setAiPanelTab("search")}
          >
            <Sparkles size={13} className="shrink-0" />
            <span>Search &amp; Preview</span>
          </button>
          <button
            type="button"
            className={`ai-modal-tab ${ai.aiPanelTab === "autoqueue" ? "is-active" : ""}`}
            onClick={() => ai.setAiPanelTab("autoqueue")}
          >
            <Radio size={13} className="shrink-0" />
            <span>Auto-fill Rules</span>
            {ai.aiAutoEnabled && <span className="ai-modal-tab-badge">ON</span>}
          </button>
          <button
            type="button"
            className={`ai-modal-tab ${ai.aiPanelTab === "keys" ? "is-active" : ""}`}
            onClick={() => {
              ai.setAiPanelTab("keys");
              void ai.fetchKeys();
            }}
          >
            <Key size={13} className="shrink-0" />
            <span>Key Pool</span>
            <span
              className={`ai-modal-tab-badge ${ai.activeKeysCount > 0 ? "" : "text-amber-400 bg-amber-500/20"}`}
            >
              {ai.activeKeysCount}
            </span>
          </button>
        </div>

        {ai.aiPanelTab === "search" && (
          <AiSearchTab ai={ai} isVoiceConnected={isVoiceConnected} summoned={summoned} />
        )}
        {ai.aiPanelTab === "autoqueue" && <AiAutoQueueTab ai={ai} summoned={summoned} />}
        {ai.aiPanelTab === "keys" && <AiKeyPoolTab ai={ai} />}
      </DialogContent>
    </Dialog>
  );
}
