import { useCallback, useEffect, useState } from "react";
import {
  aiConfirmBatch,
  aiConfirmSong,
  aiSuggest,
  contributeGeminiKey,
  deleteGeminiKey,
  getGeminiKeys,
  type AISong,
  type DiscordUser,
  type GeminiKeyInfo,
  type GeminiKeysResponse,
} from "@/lib/api";
import { getErrorMessage } from "@/types/music";

export function useAiGeminiKeys(user: DiscordUser | null, setNotice: (msg: string) => void) {
  const [geminiKeys, setGeminiKeys] = useState<GeminiKeyInfo[]>([]);
  const [activeKeysCount, setActiveKeysCount] = useState(0);
  const [totalKeysCount, setTotalKeysCount] = useState(0);
  const [isKeyAdmin, setIsKeyAdmin] = useState(false);
  const [newKeyInput, setNewKeyInput] = useState("");
  const [keySubmitting, setKeySubmitting] = useState(false);
  const [keySubmitError, setKeySubmitError] = useState("");
  const [keySubmitSuccess, setKeySubmitSuccess] = useState("");

  const applyKeysResponse = useCallback((data: GeminiKeysResponse) => {
    setGeminiKeys(data.keys || []);
    setActiveKeysCount(data.total_active || 0);
    setTotalKeysCount(data.total_keys || 0);
    setIsKeyAdmin(data.is_admin || false);
  }, []);

  const fetchKeys = useCallback(async () => {
    try {
      applyKeysResponse(await getGeminiKeys());
    } catch (err: unknown) {
      console.warn("Could not fetch Gemini keys:", err);
    }
  }, [applyKeysResponse]);

  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    const loadKeys = async () => {
      try {
        const data = await getGeminiKeys();
        if (!cancelled) applyKeysResponse(data);
      } catch (err: unknown) {
        console.warn("Could not fetch Gemini keys:", err);
      }
    };
    void loadKeys();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void loadKeys();
    }, 30000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [user, applyKeysResponse]);

  const handleContributeKey = useCallback(async () => {
    const rawKey = newKeyInput.trim();
    if (!rawKey) return;
    setKeySubmitting(true);
    setKeySubmitError("");
    setKeySubmitSuccess("");
    try {
      const res = await contributeGeminiKey(rawKey);
      setKeySubmitSuccess(res.message || "Key added successfully!");
      setNewKeyInput("");
      await fetchKeys();
      setNotice(res.message || "Gemini API Key added to the pool!");
    } catch (err: unknown) {
      setKeySubmitError(
        getErrorMessage(
          err,
          "Key validation failed. Ensure the key is active in Google AI Studio.",
        ),
      );
    } finally {
      setKeySubmitting(false);
    }
  }, [newKeyInput, fetchKeys, setNotice]);

  const handleDeleteKey = useCallback(
    async (keyId: number) => {
      try {
        await deleteGeminiKey(keyId);
        await fetchKeys();
        setNotice("API Key removed from pool");
      } catch (err: unknown) {
        setNotice(getErrorMessage(err, "Failed to remove key"));
      }
    },
    [fetchKeys, setNotice],
  );

  return {
    geminiKeys,
    activeKeysCount,
    totalKeysCount,
    isKeyAdmin,
    newKeyInput,
    setNewKeyInput,
    keySubmitting,
    keySubmitError,
    keySubmitSuccess,
    fetchKeys,
    handleContributeKey,
    handleDeleteKey,
  };
}

export function useAiSuggestions({
  currentGuildId,
  isVoiceConnected,
  aiCount,
  setNotice,
}: {
  currentGuildId: string | null;
  isVoiceConnected: boolean;
  aiCount: number;
  setNotice: (msg: string) => void;
}) {
  const [aiSearchPrompt, setAiSearchPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAdding, setAiAdding] = useState<Set<string>>(new Set());
  const [aiAddingAll, setAiAddingAll] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<AISong[]>([]);
  const [aiError, setAiError] = useState("");

  const handleAISuggest = useCallback(async () => {
    if (!aiSearchPrompt.trim() || !currentGuildId || !isVoiceConnected) return;
    setAiLoading(true);
    setAiError("");
    setAiSuggestions([]);
    try {
      const res = await aiSuggest(currentGuildId, aiSearchPrompt.trim(), aiCount);
      setAiSuggestions((res.songs || []).slice(0, Math.max(1, aiCount)));
    } catch (err: unknown) {
      setAiError(getErrorMessage(err, "AI service unavailable. Check GEMINI_API_KEY."));
    } finally {
      setAiLoading(false);
    }
  }, [aiSearchPrompt, aiCount, currentGuildId, isVoiceConnected]);

  const handleAIAddSong = useCallback(
    async (song: AISong) => {
      if (!currentGuildId || !isVoiceConnected) return;
      setAiAdding((prev) => new Set(prev).add(song.url));
      try {
        await aiConfirmSong(currentGuildId, song);
        setNotice(`Added: ${song.title}`);
        setAiSuggestions((prev) => prev.filter((s) => s.url !== song.url));
      } catch (err: unknown) {
        setNotice(getErrorMessage(err, "Failed to add song"));
      } finally {
        setAiAdding((prev) => {
          const next = new Set(prev);
          next.delete(song.url);
          return next;
        });
      }
    },
    [currentGuildId, isVoiceConnected, setNotice],
  );

  const handleAIAddAll = useCallback(async () => {
    if (!currentGuildId || !isVoiceConnected || !aiSuggestions.length || aiAddingAll) return;
    const toAdd = [...aiSuggestions];
    setAiAddingAll(true);
    try {
      const res = await aiConfirmBatch(currentGuildId, toAdd);
      setAiSuggestions([]);
      setNotice(`Added ${res?.added_count ?? toAdd.length} AI songs to queue`);
    } catch {
      let added = 0;
      for (const song of toAdd) {
        try {
          await aiConfirmSong(currentGuildId, song);
          added++;
        } catch {
          // Continue adding remaining songs when a single fallback confirmation fails
        }
      }
      setAiSuggestions([]);
      setNotice(`Added ${added} AI songs to queue`);
    } finally {
      setAiAddingAll(false);
    }
  }, [currentGuildId, isVoiceConnected, aiSuggestions, aiAddingAll, setNotice]);

  return {
    aiSearchPrompt,
    setAiSearchPrompt,
    aiLoading,
    aiAdding,
    aiAddingAll,
    aiSuggestions,
    setAiSuggestions,
    aiError,
    setAiError,
    handleAISuggest,
    handleAIAddSong,
    handleAIAddAll,
  };
}
