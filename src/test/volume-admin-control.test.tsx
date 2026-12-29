import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import * as api from "@/lib/api";
import { Route } from "@/routes/index";
import { MockEventSource } from "./mockEventSource";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    checkAuth: vi.fn(),
    checkAuthSession: vi.fn(),
    getGuilds: vi.fn(),
    getStreamUrl: vi.fn().mockResolvedValue("http://localhost:8000/api/stream/guild1"),
    fetchActiveTheme: vi.fn().mockResolvedValue("inferno"),
    getThemeStreamUrl: vi.fn().mockResolvedValue("http://localhost:8000/api/theme/stream"),
    getLyrics: vi.fn().mockResolvedValue({ lyrics: null }),
    getAIAutoQueue: vi
      .fn()
      .mockResolvedValue({ enabled: false, prompt: "", count: 5, threshold: 2 }),
    getGeminiKeys: vi.fn().mockResolvedValue({ keys: [] }),
    controlVolume: vi.fn().mockResolvedValue({ status: "success" }),
  };
});

describe("Master Volume Admin Authorization in UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    MockEventSource.instances = [];
    vi.stubGlobal("EventSource", MockEventSource);
    localStorage.clear();
    vi.mocked(api.checkAuthSession).mockResolvedValue({
      user: {
        id: "user-regular",
        username: "Listener",
        avatar: null,
      },
      isGlobalAdmin: false,
    });
  });

  it("disables master volume controls for non-admin users and never calls controlVolume", async () => {
    vi.mocked(api.getGuilds).mockResolvedValue({
      guilds: [
        {
          id: "guild1",
          name: "Test Server",
          icon: null,
          channel_id: "ch1",
          channel_name: "General",
          bot_connected: true,
          is_admin: false,
        },
      ],
    });

    const Component = Route.options.component!;
    render(<Component />);

    const muteBtn = await screen.findByRole("button", { name: /Master volume \(Admin only\)/i });
    expect(muteBtn).toBeDisabled();

    const sliderThumb = screen.getByRole("slider");
    expect(sliderThumb).toHaveAttribute("data-disabled", "");

    fireEvent.click(muteBtn);
    expect(api.controlVolume).not.toHaveBeenCalled();
  });

  it("enables master volume controls for guild admins and calls controlVolume", async () => {
    vi.mocked(api.getGuilds).mockResolvedValue({
      guilds: [
        {
          id: "guild1",
          name: "Test Server",
          icon: null,
          channel_id: "ch1",
          channel_name: "General",
          bot_connected: true,
          is_admin: true,
        },
      ],
    });

    const Component = Route.options.component!;
    render(<Component />);

    const muteBtn = await screen.findByRole("button", { name: /Mute volume/i });
    expect(muteBtn).not.toBeDisabled();

    const sliderThumb = screen.getByRole("slider");
    expect(sliderThumb).not.toHaveAttribute("data-disabled");

    fireEvent.click(muteBtn);
    await waitFor(() => {
      expect(api.controlVolume).toHaveBeenCalledWith("guild1", 0);
    });
  });
});
