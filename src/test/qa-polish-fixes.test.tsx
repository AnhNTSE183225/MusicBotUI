import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { sampleAmbientPalette, type AmbientPalette } from "@/lib/ambientColor";
import { PlayerPanel } from "@/components/music-room/PlayerPanel";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AiSearchTab, type AiController } from "@/components/music-room/AiAssistantTabs";
import type { Track } from "@/types/music";

function createSampleTrack(image: string): Track {
  return {
    id: "track-1",
    title: "Bohemian Rhapsody",
    artist: "Queen Official",
    album: "Discord",
    image,
    duration: 359,
    requestedBy: "_theanh_",
    requestedAvatar: null,
    status: "ready",
  };
}

function buildPlayerPanelElement(imageUrl: string) {
  return (
    <TooltipProvider>
      <PlayerPanel
        displayCurrent={createSampleTrack(imageUrl)}
        room={{
          user: null,
          guildName: "Test Server",
          isGuildAdmin: true,
          isVoiceConnected: true,
          theme: "inferno",
          activeTab: "queue",
        }}
        playback={{
          playing: true,
          stopped: false,
          loop: false,
          volume: 80,
          position: 10,
          votes: {
            skip: 0,
            skipRequired: 1,
            pause: 0,
            pauseRequired: 1,
            resume: 0,
            resumeRequired: 1,
            stop: 0,
            stopRequired: 1,
          },
        }}
        actions={{
          onLoop: vi.fn(),
          onTogglePlay: vi.fn(),
          onSkip: vi.fn(),
          onToggleLyrics: vi.fn(),
          onVolumeChange: vi.fn(),
          onShowTrackDetails: vi.fn(),
        }}
      />
    </TooltipProvider>
  );
}

function createMockAiController(suggestionCount: number): AiController {
  const suggestions = Array.from({ length: suggestionCount }, (_, idx) => ({
    title: `Song ${idx + 1}`,
    artist: "Indie Artist",
    url: `https://www.youtube.com/watch?v=vid${idx + 1}`,
    thumbnail: `https://i.ytimg.com/vi/vid${idx + 1}/mqdefault.jpg`,
    duration: 210,
  }));

  return {
    aiPanelOpen: true,
    aiPanelTab: "search",
    setAiPanelTab: vi.fn(),
    openPanel: vi.fn(),
    closePanel: vi.fn(),
    aiSearchPrompt: "chill acoustic",
    setAiSearchPrompt: vi.fn(),
    aiAutoPrompt: "",
    aiCount: 5,
    setAiCount: vi.fn(),
    aiThreshold: 2,
    aiAutoEnabled: false,
    aiLoading: false,
    aiAdding: new Set<string>(),
    aiAddingAll: false,
    aiSuggestions: suggestions,
    aiError: "",
    aiConfig: { enabled: false, prompt: "", count: 5, threshold: 2 },
    formAutoEnabled: false,
    setFormAutoEnabled: vi.fn(),
    formAutoPrompt: "",
    setFormAutoPrompt: vi.fn(),
    formCount: 5,
    setFormCount: vi.fn(),
    formThreshold: 2,
    setFormThreshold: vi.fn(),
    geminiKeys: [],
    activeKeysCount: 1,
    totalKeysCount: 1,
    isKeyAdmin: false,
    newKeyInput: "",
    setNewKeyInput: vi.fn(),
    keySubmitting: false,
    keySubmitError: "",
    keySubmitSuccess: "",
    fetchKeys: vi.fn(async () => {}),
    applySseAiState: vi.fn(),
    disableAiOnDisconnect: vi.fn(),
    handleAISuggest: vi.fn(async () => {}),
    handleAIAddSong: vi.fn(async () => {}),
    handleAIAddAll: vi.fn(async () => {}),
    handleAISaveConfig: vi.fn(async () => {}),
    handleUseSearchVibeForAutoQueue: vi.fn(),
    handleContributeKey: vi.fn(async () => {}),
    handleDeleteKey: vi.fn(async () => {}),
  };
}

describe("Live QA P2 polish fixes", () => {
  it("skips cross-origin Image fetch for YouTube thumbnail hosts in sampleAmbientPalette", () => {
    const imageSpy = vi.spyOn(globalThis, "Image");

    try {
      const received: AmbientPalette[] = [];
      const cleanup = sampleAmbientPalette(
        "https://i.ytimg.com/vi_webp/dQw4w9WgXcQ/maxresdefault.webp",
        (palette) => {
          received.push(palette);
        },
      );
      cleanup();

      expect(imageSpy).not.toHaveBeenCalled();
      expect(received).toHaveLength(1);
      expect(received[0]?.primary).toMatch(/^rgb\(/);
    } finally {
      imageSpy.mockRestore();
    }
  });

  it("falls back to hqdefault.jpg when YouTube maxresdefault returns a 120px placeholder or errors", () => {
    const { rerender } = render(
      buildPlayerPanelElement("https://i.ytimg.com/vi/fJ9rUzIMcZQ/maxresdefault.jpg"),
    );

    const img = screen.getByAltText("Bohemian Rhapsody album artwork");
    expect(img).toBeInstanceOf(HTMLImageElement);
    Object.defineProperty(img, "naturalWidth", { configurable: true, value: 120 });
    fireEvent.load(img);
    expect(img).toHaveAttribute("src", "https://i.ytimg.com/vi/fJ9rUzIMcZQ/hqdefault.jpg");

    rerender(buildPlayerPanelElement("https://i.ytimg.com/vi_webp/dQw4w9WgXcQ/maxresdefault.webp"));

    const webpImg = screen.getByAltText("Bohemian Rhapsody album artwork");
    expect(webpImg).toBeInstanceOf(HTMLImageElement);
    fireEvent.error(webpImg);
    expect(webpImg).toHaveAttribute("src", "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg");
  });

  it("renders singular '1 suggestion' and plural '2 suggestions' in AI Search", () => {
    const { rerender } = render(
      <AiSearchTab ai={createMockAiController(1)} isVoiceConnected={true} summoned={true} />,
    );
    expect(screen.getByText("1 suggestion")).toBeInTheDocument();

    rerender(
      <AiSearchTab ai={createMockAiController(2)} isVoiceConnected={true} summoned={true} />,
    );
    expect(screen.getByText("2 suggestions")).toBeInTheDocument();
  });
});
