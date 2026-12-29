import { useCallback, useEffect, useRef, useState } from "react";
import {
  getAIAutoQueue,
  setAIAutoQueue,
  type AIAutoQueueConfig,
  type DiscordUser,
} from "@/lib/api";
import { mergeAiConfigFromSse } from "@/hooks/useQueueStream";
import { useAiGeminiKeys, useAiSuggestions } from "@/hooks/useAiAssistantParts";
import { getErrorMessage, resolveDiscordAvatarUrl } from "@/types/music";

type AiPanelTab = "search" | "autoqueue" | "keys";

interface UseAiAssistantOptions {
  currentGuildId: string | null;
  user: DiscordUser | null;
  isVoiceConnected: boolean;
  summoned: boolean;
  setNotice: (msg: string) => void;
}

function useAiAutoQueueConfig({
  currentGuildId,
  user,
  isVoiceConnected,
  summoned,
  setNotice,
  onGuildReset,
}: UseAiAssistantOptions & { onGuildReset: () => void }) {
  const [aiAutoPrompt, setAiAutoPrompt] = useState("");
  const [aiCount, setAiCount] = useState(5);
  const [aiThreshold, setAiThreshold] = useState(2);
  const [aiAutoEnabled, setAiAutoEnabled] = useState(false);
  const [aiConfig, setAiConfig] = useState<AIAutoQueueConfig | null>(null);
  const [formAutoEnabled, setFormAutoEnabled] = useState(false);
  const [formAutoPrompt, setFormAutoPrompt] = useState("");
  const [formCount, setFormCount] = useState(5);
  const [formThreshold, setFormThreshold] = useState(2);
  const latestAiConfigRef = useRef({ enabled: false, prompt: "", count: 5, threshold: 2 });

  useEffect(() => {
    if (!currentGuildId || !user) return undefined;
    let cancelled = false;
    void getAIAutoQueue(currentGuildId)
      .then((cfg) => {
        if (cancelled) return;
        const nextPrompt = cfg.prompt || "";
        const nextCount = cfg.count ?? 5;
        const nextThreshold = cfg.threshold ?? 2;
        const nextEnabled = cfg.enabled ?? false;
        latestAiConfigRef.current = {
          enabled: nextEnabled,
          prompt: nextPrompt,
          count: nextCount,
          threshold: nextThreshold,
        };
        setAiConfig(cfg);
        setAiAutoPrompt(nextPrompt);
        setAiCount(nextCount);
        setAiThreshold(nextThreshold);
        setAiAutoEnabled(nextEnabled);
        setFormAutoPrompt((prev) => prev || nextPrompt);
        setFormCount((prev) => (prev === 5 && cfg.count !== undefined ? cfg.count : prev));
        setFormThreshold((prev) =>
          prev === 2 && cfg.threshold !== undefined ? cfg.threshold : prev,
        );
        onGuildReset();
      })
      .catch(() => {
        if (cancelled) return;
        latestAiConfigRef.current = { enabled: false, prompt: "", count: 5, threshold: 2 };
        setAiConfig(null);
        setAiAutoPrompt("");
        setAiCount(5);
        setAiThreshold(2);
        setAiAutoEnabled(false);
        onGuildReset();
      });
    return () => {
      cancelled = true;
    };
  }, [currentGuildId, user, onGuildReset]);

  const commitConfigState = useCallback(
    (cfg: AIAutoQueueConfig, updatedConfig: AIAutoQueueConfig) => {
      latestAiConfigRef.current = {
        enabled: cfg.enabled,
        prompt: cfg.prompt,
        count: cfg.count,
        threshold: cfg.threshold,
      };
      setAiConfig(updatedConfig);
      setAiAutoEnabled(cfg.enabled);
      setAiAutoPrompt(cfg.prompt);
      setAiCount(cfg.count);
      setAiThreshold(cfg.threshold);
      setFormAutoEnabled(cfg.enabled);
      setFormAutoPrompt(cfg.prompt);
      setFormCount(cfg.count);
      setFormThreshold(cfg.threshold);
    },
    [],
  );

  const handleAISaveConfig = useCallback(
    async (
      enabled: boolean,
      overridePrompt?: string,
      overrideCount?: number,
      overrideThreshold?: number,
    ) => {
      if (!currentGuildId || !isVoiceConnected) return;
      if (!summoned) {
        setNotice("Bot must join a voice channel before enabling Auto-fill.");
        return;
      }
      const cfg: AIAutoQueueConfig = {
        enabled,
        prompt: (overridePrompt ?? aiAutoPrompt).trim(),
        count: overrideCount ?? aiCount,
        threshold: overrideThreshold ?? aiThreshold,
      };
      try {
        const res = await setAIAutoQueue(currentGuildId, cfg);
        const updatedConfig: AIAutoQueueConfig = res?.config ?? {
          ...cfg,
          set_by_name: user?.global_name || user?.username || "You",
          set_by_avatar: resolveDiscordAvatarUrl(user),
        };
        commitConfigState(cfg, updatedConfig);
        setNotice(
          enabled
            ? `AI Auto-Queue enabled ("${cfg.prompt || "Active"}")`
            : "AI Auto-Queue disabled",
        );
      } catch (err: unknown) {
        setNotice(getErrorMessage(err, "Failed to update AI config"));
      }
    },
    [
      currentGuildId,
      isVoiceConnected,
      summoned,
      aiAutoPrompt,
      aiCount,
      aiThreshold,
      user,
      commitConfigState,
      setNotice,
    ],
  );

  const syncFormFromLatest = useCallback(() => {
    const latest = latestAiConfigRef.current;
    setFormAutoEnabled(latest.enabled);
    setFormAutoPrompt(latest.prompt);
    setFormCount(latest.count || 5);
    setFormThreshold(latest.threshold || 2);
  }, []);

  const applySseAiState = useCallback(
    (
      enabled: boolean,
      prompt?: string | null,
      setByName?: string | null,
      setByAvatar?: string | null,
    ) => {
      latestAiConfigRef.current = {
        ...latestAiConfigRef.current,
        enabled,
        ...(prompt !== undefined && prompt !== null ? { prompt } : {}),
      };
      setAiAutoEnabled(enabled);
      setAiConfig((prev) =>
        mergeAiConfigFromSse(prev, enabled, prompt, setByName, setByAvatar, user),
      );
    },
    [user],
  );

  const disableAiOnDisconnect = useCallback(() => {
    latestAiConfigRef.current = { ...latestAiConfigRef.current, enabled: false };
    setAiAutoEnabled(false);
    setAiConfig((prev) => (prev ? { ...prev, enabled: false } : prev));
  }, []);

  return {
    aiAutoPrompt,
    setAiAutoPrompt,
    aiCount,
    setAiCount,
    aiThreshold,
    aiAutoEnabled,
    aiConfig,
    formAutoEnabled,
    setFormAutoEnabled,
    formAutoPrompt,
    setFormAutoPrompt,
    formCount,
    setFormCount,
    formThreshold,
    setFormThreshold,
    syncFormFromLatest,
    applySseAiState,
    disableAiOnDisconnect,
    handleAISaveConfig,
  };
}

export function useAiAssistant(options: UseAiAssistantOptions) {
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [aiPanelTab, setAiPanelTab] = useState<AiPanelTab>("search");
  const resetSuggestionsRef = useRef<() => void>(() => {});

  const onGuildReset = useCallback(() => {
    resetSuggestionsRef.current();
  }, []);

  const autoQueue = useAiAutoQueueConfig({ ...options, onGuildReset });
  const suggestions = useAiSuggestions({
    currentGuildId: options.currentGuildId,
    isVoiceConnected: options.isVoiceConnected,
    aiCount: autoQueue.aiCount,
    setNotice: options.setNotice,
  });
  const keys = useAiGeminiKeys(options.user, options.setNotice);

  const { setAiSuggestions, setAiError, aiSearchPrompt } = suggestions;
  useEffect(() => {
    resetSuggestionsRef.current = () => {
      setAiSuggestions([]);
      setAiError("");
    };
  }, [setAiSuggestions, setAiError]);

  const { syncFormFromLatest, setAiAutoPrompt, setFormAutoPrompt, handleAISaveConfig } = autoQueue;
  const openPanel = useCallback(
    (tab: AiPanelTab) => {
      setAiPanelTab(tab);
      syncFormFromLatest();
      setAiPanelOpen(true);
    },
    [syncFormFromLatest],
  );

  const closePanel = useCallback(() => {
    setAiPanelOpen(false);
    setAiError("");
  }, [setAiError]);

  const handleUseSearchVibeForAutoQueue = useCallback(() => {
    const trimmed = aiSearchPrompt.trim();
    if (!trimmed) return;
    setAiAutoPrompt(trimmed);
    setFormAutoPrompt(trimmed);
    void handleAISaveConfig(true, trimmed);
    options.setNotice(`Auto-fill vibe updated to: "${trimmed}" (Auto-fill is ON)`);
  }, [aiSearchPrompt, setAiAutoPrompt, setFormAutoPrompt, handleAISaveConfig, options]);

  return {
    aiPanelOpen,
    aiPanelTab,
    setAiPanelTab,
    openPanel,
    closePanel,
    aiSearchPrompt: suggestions.aiSearchPrompt,
    setAiSearchPrompt: suggestions.setAiSearchPrompt,
    aiAutoPrompt: autoQueue.aiAutoPrompt,
    aiCount: autoQueue.aiCount,
    setAiCount: autoQueue.setAiCount,
    aiThreshold: autoQueue.aiThreshold,
    aiAutoEnabled: autoQueue.aiAutoEnabled,
    aiLoading: suggestions.aiLoading,
    aiAdding: suggestions.aiAdding,
    aiAddingAll: suggestions.aiAddingAll,
    aiSuggestions: suggestions.aiSuggestions,
    aiError: suggestions.aiError,
    aiConfig: autoQueue.aiConfig,
    formAutoEnabled: autoQueue.formAutoEnabled,
    setFormAutoEnabled: autoQueue.setFormAutoEnabled,
    formAutoPrompt: autoQueue.formAutoPrompt,
    setFormAutoPrompt: autoQueue.setFormAutoPrompt,
    formCount: autoQueue.formCount,
    setFormCount: autoQueue.setFormCount,
    formThreshold: autoQueue.formThreshold,
    setFormThreshold: autoQueue.setFormThreshold,
    geminiKeys: keys.geminiKeys,
    activeKeysCount: keys.activeKeysCount,
    totalKeysCount: keys.totalKeysCount,
    isKeyAdmin: keys.isKeyAdmin,
    newKeyInput: keys.newKeyInput,
    setNewKeyInput: keys.setNewKeyInput,
    keySubmitting: keys.keySubmitting,
    keySubmitError: keys.keySubmitError,
    keySubmitSuccess: keys.keySubmitSuccess,
    fetchKeys: keys.fetchKeys,
    applySseAiState: autoQueue.applySseAiState,
    disableAiOnDisconnect: autoQueue.disableAiOnDisconnect,
    handleAISuggest: suggestions.handleAISuggest,
    handleAIAddSong: suggestions.handleAIAddSong,
    handleAIAddAll: suggestions.handleAIAddAll,
    handleAISaveConfig: autoQueue.handleAISaveConfig,
    handleUseSearchVibeForAutoQueue,
    handleContributeKey: keys.handleContributeKey,
    handleDeleteKey: keys.handleDeleteKey,
  };
}
