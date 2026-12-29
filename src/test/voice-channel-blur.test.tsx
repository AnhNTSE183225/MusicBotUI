import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import * as api from "@/lib/api";
import { Route } from "@/routes/index";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    checkAuth: vi.fn(),
    checkAuthSession: vi.fn(),
    getGuilds: vi.fn(),
    getStreamUrl: vi.fn().mockResolvedValue("http://localhost:8000/api/stream/123"),
    fetchActiveTheme: vi.fn().mockResolvedValue("inferno"),
    getThemeStreamUrl: vi.fn().mockResolvedValue("http://localhost:8000/api/theme/stream"),
    getLyrics: vi.fn().mockResolvedValue({ lyrics: null }),
    getAIAutoQueue: vi.fn().mockResolvedValue({ enabled: false }),
  };
});

describe("Voice channel gating & Contribution section", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("displays sign in overlay and dims main UI when not logged in", async () => {
    vi.mocked(api.checkAuthSession).mockResolvedValue({ user: null, isGlobalAdmin: false });
    vi.mocked(api.getGuilds).mockResolvedValue({ guilds: [] });

    const Component = Route.options.component!;
    render(<Component />);

    await waitFor(() => {
      expect(screen.getByText("Sign in to listen")).toBeInTheDocument();
    });

    const main = document.querySelector(".room-main");
    expect(main).toHaveStyle("opacity: 0.25");
    expect(main).toHaveStyle("pointer-events: none");
    expect(main).toHaveAttribute("inert");
  });

  it("shows listen-in mode with sharp live room and disabled controls when logged in but not in VC", async () => {
    vi.mocked(api.checkAuthSession).mockResolvedValue({
      user: { id: "12345", username: "TestUser", avatar: null },
      isGlobalAdmin: false,
    });
    vi.mocked(api.getGuilds).mockResolvedValue({ guilds: [] });

    const Component = Route.options.component!;
    render(<Component />);

    await waitFor(() => {
      expect(screen.getByRole("region", { name: /Listen-in mode/i })).toBeInTheDocument();
      expect(screen.getByText(/TestUser/)).toBeInTheDocument();
      expect(screen.getByText("I've joined a voice channel")).toBeInTheDocument();
      expect(screen.getByText("Join a voice channel to add songs")).toBeInTheDocument();
    });

    expect(screen.queryByRole("heading", { name: "Join a voice channel" })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /Schedule/i })).not.toBeInTheDocument();
    expect(screen.getByText("Watching")).toBeInTheDocument();

    // Room content stays fully sharp, readable, and interactive for scrolling/viewing
    const main = document.querySelector(".room-main");
    expect(main).not.toHaveStyle("opacity: 0.25");
    expect(main).not.toHaveAttribute("inert");
  });

  it("restores UI and shows live session when user is in a voice channel", async () => {
    vi.mocked(api.checkAuthSession).mockResolvedValue({
      user: { id: "12345", username: "TestUser", avatar: null },
      isGlobalAdmin: false,
    });
    vi.mocked(api.getGuilds).mockResolvedValue({
      guilds: [
        {
          id: "guild1",
          name: "Cool Server",
          channel_id: "vc1",
          channel_name: "music-lounge",
          bot_connected: true,
        },
      ],
    });

    const Component = Route.options.component!;
    render(<Component />);

    await waitFor(() => {
      expect(screen.getByText(/Live/)).toBeInTheDocument();
    });

    const main = document.querySelector(".room-main");
    expect(main).not.toHaveStyle("opacity: 0.25");
    expect(main).not.toHaveAttribute("inert");
  });

  it("automatically selects guild where user is in voice channel instead of showing not connected overlay for another server", async () => {
    vi.mocked(api.checkAuthSession).mockResolvedValue({
      user: { id: "12345", username: "TestUser", avatar: null },
      isGlobalAdmin: false,
    });
    vi.mocked(api.getGuilds).mockResolvedValue({
      guilds: [
        {
          id: "guild1",
          name: "Inactive Guild",
          channel_id: null,
          channel_name: null,
          bot_connected: false,
        },
        {
          id: "guild2",
          name: "Active Voice Guild",
          channel_id: "vc2",
          channel_name: "gaming-voice",
          bot_connected: true,
        },
      ],
    });

    const Component = Route.options.component!;
    render(<Component />);

    await waitFor(() => {
      expect(screen.getAllByText("Active Voice Guild")[0]).toBeInTheDocument();
      expect(screen.getByText(/Live/)).toBeInTheDocument();
    });

    // Should NOT show the "Join a voice channel in Inactive Guild" modal
    expect(screen.queryByText("Join a voice channel")).not.toBeInTheDocument();
  });

  it("opens contribution modal with UI and backend github links from footer", async () => {
    vi.mocked(api.checkAuthSession).mockResolvedValue({
      user: { id: "12345", username: "TestUser", avatar: null },
      isGlobalAdmin: false,
    });
    vi.mocked(api.getGuilds).mockResolvedValue({
      guilds: [
        {
          id: "guild1",
          name: "Cool Server",
          channel_id: "vc1",
          channel_name: "general",
          bot_connected: true,
        },
      ],
    });

    const Component = Route.options.component!;
    render(<Component />);

    await waitFor(() => {
      expect(screen.getByText("Live")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /Contribute or report a bug/i }),
      ).toBeInTheDocument();
    });

    const contributeBtn = screen.getByRole("button", { name: /Contribute or report a bug/i });
    fireEvent.click(contributeBtn);

    await waitFor(() => {
      expect(screen.getByText("Contribute to MusicBỏTúi & Report Bugs")).toBeInTheDocument();
    });

    const uiLink = screen.getAllByRole("link", { name: /AnhNTSE183225\/MusicBotUI/i })[0];
    expect(uiLink).toHaveAttribute("href", "https://github.com/AnhNTSE183225/MusicBotUI");

    const backendLink = screen.getAllByRole("link", { name: /AnhNTSE183225\/music-bot/i })[0];
    expect(backendLink).toHaveAttribute("href", "https://github.com/AnhNTSE183225/music-bot");
  });

  it("shows listen-in banner and listener count when guilds exist but user is not in voice", async () => {
    vi.mocked(api.checkAuthSession).mockResolvedValue({
      user: { id: "12345", username: "TestUser", avatar: null },
      isGlobalAdmin: false,
    });
    vi.mocked(api.getGuilds).mockResolvedValue({
      guilds: [
        {
          id: "guild1",
          name: "Gaming Community",
          bot_connected: true,
          bot_channel_name: "General",
          listener_count: 3,
        },
        {
          id: "guild2",
          name: "Anime Lounge",
          bot_connected: false,
        },
      ],
    });

    const Component = Route.options.component!;
    render(<Component />);

    await waitFor(() => {
      expect(screen.getByRole("region", { name: /Listen-in mode/i })).toBeInTheDocument();
      expect(screen.getByText(/3 listening/)).toBeInTheDocument();
      expect(screen.getByText(/in #General/)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /Open Discord/i })).toBeInTheDocument();
    });

    const main = document.querySelector(".room-main");
    expect(main).not.toHaveStyle("opacity: 0.25");
    expect(main).not.toHaveAttribute("inert");
  });
});
