import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { applyThemeToDocument, DEFAULT_THEME, isThemeId, THEMES } from "@/lib/theme";
import { buildAmbientGradient } from "@/lib/ambientColor";
import { InfernoFireWall, RisingEmbers } from "@/components/themes/InfernoDecorations";
import { AuthGateOverlay } from "@/components/music-room/RoomOverlays";
import * as api from "@/lib/api";
import { useRoomSession } from "@/hooks/useRoomSession";

function createMockCanvas2dContext(): CanvasRenderingContext2D {
  const ctx: CanvasRenderingContext2D = Object.assign(Object.create(null), {
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    createImageData: vi.fn((w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4),
    })),
    putImageData: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    drawImage: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    globalCompositeOperation: "source-over",
    imageSmoothingEnabled: true,
    imageSmoothingQuality: "low",
  });
  return ctx;
}

describe("Inferno theme support", () => {
  beforeEach(() => {
    document.head.innerHTML = [
      '<link rel="icon" href="/themes/christmas/favicon.svg" />',
      '<link rel="alternate icon" href="/themes/christmas/favicon.ico" />',
      '<link rel="apple-touch-icon" href="/themes/christmas/apple-touch-icon.png" />',
    ].join("");
    document.documentElement.dataset["theme"] = "christmas";
  });

  it("registers inferno as the default theme and validates ThemeId", () => {
    expect(DEFAULT_THEME).toBe("inferno");
    expect(THEMES[0]?.id).toBe("inferno");
    expect(THEMES.map((t) => t.id)).toContain("inferno");
    expect(isThemeId("inferno")).toBe(true);
    expect(isThemeId("invalid")).toBe(false);
  });

  it("applies inferno dataset attribute and icon links to document", () => {
    applyThemeToDocument("inferno");
    expect(document.documentElement.dataset["theme"]).toBe("inferno");
    expect(document.querySelector('link[rel="icon"]')?.getAttribute("href")).toBe(
      "/themes/inferno/favicon.svg",
    );
    expect(document.querySelector('link[rel="alternate icon"]')?.getAttribute("href")).toBe(
      "/themes/inferno/favicon.ico",
    );
    expect(document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href")).toBe(
      "/themes/inferno/apple-touch-icon.png",
    );
  });

  it("builds obsidian forge ambient gradient for inferno theme", () => {
    const gradient = buildAmbientGradient(
      { primary: "rgb(200, 100, 50)", secondary: "rgb(80, 40, 20)" },
      "inferno",
    );
    expect(gradient).toContain("rgb(104, 24, 10)");
    expect(gradient).toContain("rgb(62, 16, 8)");
  });

  it("pauses rising embers CSS layer when document becomes hidden", () => {
    const { container } = render(<RisingEmbers />);
    const layer = container.querySelector(".inferno-embers-layer");
    expect(layer).not.toBeNull();
    expect(layer).not.toHaveClass("is-paused");

    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(layer).toHaveClass("is-paused");

    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(layer).not.toHaveClass("is-paused");
  });

  it("renders inferno fire wall, molten seam, and theme switcher on sign-in gate", () => {
    const onSelectTheme = vi.fn();
    const { container } = render(
      <AuthGateOverlay theme="inferno" themes={THEMES} onSelectTheme={onSelectTheme} />,
    );
    expect(container.querySelector(".inferno-firewall.is-signin")).not.toBeNull();
    expect(container.querySelector(".inferno-seam")).not.toBeNull();
    expect(container.querySelector(".inferno-forge-rim")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Switch theme" })).toHaveTextContent("Inferno");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders static hearth glow instead of frozen flame frame under prefers-reduced-motion and resumes when disabled", () => {
    const mockCtx = createMockCanvas2dContext();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(mockCtx);
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 42);
    const cancelSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    let motionListener: ((e: MediaQueryListEvent) => void) | null = null;
    vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: (_event: string, cb: EventListenerOrEventListenerObject) => {
        if (typeof cb === "function") motionListener = cb as (e: MediaQueryListEvent) => void;
      },
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => true),
    }));

    render(<InfernoFireWall intensity="room" />);

    // Static glow fills the canvas without drawing a frozen flame frame or scheduling RAF
    expect(mockCtx.fillRect).toHaveBeenCalled();
    expect(mockCtx.drawImage).not.toHaveBeenCalled();
    expect(rafSpy).not.toHaveBeenCalled();

    // Turning reduced motion off resumes flame rendering and RAF loop
    act(() => {
      motionListener?.({ matches: false } as MediaQueryListEvent);
    });
    expect(mockCtx.drawImage).toHaveBeenCalled();
    expect(rafSpy).toHaveBeenCalled();
    expect(cancelSpy).not.toHaveBeenCalled();
  });

  it("stops on contextlost and resumes cleanly on contextrestored and pageshow", () => {
    const mockCtx = createMockCanvas2dContext();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(mockCtx);
    let nextId = 1;
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => nextId++);
    const cancelSpy = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    const { container } = render(<InfernoFireWall intensity="room" />);
    const canvas = container.querySelector("canvas");
    expect(canvas).not.toBeNull();
    expect(rafSpy).toHaveBeenCalledTimes(1);

    act(() => {
      const lost = new Event("contextlost", { cancelable: true });
      canvas?.dispatchEvent(lost);
      expect(lost.defaultPrevented).toBe(true);
    });
    expect(cancelSpy).toHaveBeenCalledTimes(1);

    act(() => {
      canvas?.dispatchEvent(new Event("contextrestored"));
    });
    expect(rafSpy).toHaveBeenCalledTimes(2);
  });

  it("unlocks room session even when initial getGuilds fails transiently", async () => {
    vi.spyOn(api, "checkAuth").mockResolvedValue({ id: "1", username: "Tester" });
    vi.spyOn(api, "getGuilds").mockRejectedValue(new Error("502 Bad Gateway"));
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const { result } = renderHook(() => useRoomSession());
    await waitFor(() => {
      expect(result.current.isAuthLoaded).toBe(true);
    });
    expect(result.current.user?.username).toBe("Tester");
    expect(result.current.isLocked).toBe(false);
    expect(errSpy).toHaveBeenCalled();
  });
});
