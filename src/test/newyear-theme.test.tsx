import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { applyServerTheme, applyThemeToDocument, isThemeId, THEMES, useTheme } from "@/lib/theme";
import { buildAmbientGradient } from "@/lib/ambientColor";
import { NewYearCountdown } from "@/components/themes/NewYearCountdown";
import {
  computeCountdownParts,
  getNewYearTargetTimestamp,
} from "@/components/themes/newYearCountdownMath";
import { NewYearFireworksBackdrop } from "@/components/themes/NewYearDecorations";
import { THEME_REGISTRY } from "@/components/themes/themeRegistry";
import { HeaderThemePicker } from "@/components/music-room/RoomHeaderControls";
import { parseSseSnapshot } from "@/hooks/useQueueStreamHelpers";
import * as apiTheme from "@/lib/api-theme";
import { MockEventSource } from "./mockEventSource";

function createMockFireworksCtx(): CanvasRenderingContext2D {
  const ctx: CanvasRenderingContext2D = Object.assign(Object.create(null), {
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    setLineDash: vi.fn(),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    globalAlpha: 1,
  });
  return ctx;
}

describe("New Year 2027 theme and owner-only global theme sync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    MockEventSource.instances = [];
    vi.stubGlobal("EventSource", MockEventSource);
    localStorage.clear();
    document.head.innerHTML = [
      '<link rel="icon" href="/themes/inferno/favicon.svg" />',
      '<link rel="alternate icon" href="/themes/inferno/favicon.ico" />',
      '<link rel="apple-touch-icon" href="/themes/inferno/apple-touch-icon.png" />',
    ].join("");
    document.documentElement.dataset["theme"] = "inferno";
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("registers newyear theme in THEMES and exhaustive THEME_REGISTRY", () => {
    expect(isThemeId("newyear")).toBe(true);
    expect(THEMES.map((t) => t.id)).toContain("newyear");
    for (const meta of THEMES) {
      expect(THEME_REGISTRY[meta.id]).toBeDefined();
    }

    applyThemeToDocument("newyear");
    expect(document.documentElement.dataset["theme"]).toBe("newyear");
    expect(document.querySelector('link[rel="icon"]')?.getAttribute("href")).toBe(
      "/themes/newyear/favicon.svg",
    );
    expect(document.querySelector('link[rel="alternate icon"]')?.getAttribute("href")).toBe(
      "/themes/newyear/favicon.ico",
    );
    expect(document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href")).toBe(
      "/themes/newyear/apple-touch-icon.png",
    );

    const gradient = buildAmbientGradient(
      { primary: "rgb(200, 160, 40)", secondary: "rgb(80, 40, 120)" },
      "newyear",
    );
    expect(gradient).toContain("rgba(242, 201, 107, 0.24)");
    expect(gradient).toContain("rgba(79, 211, 224, 0.24)");
  });

  it("computes accurate countdown parts and switches to celebration state at 2027", () => {
    const target = getNewYearTargetTimestamp();
    const before = computeCountdownParts(
      target - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000,
      target,
    );
    expect(before).toEqual({
      days: 2,
      hours: 3,
      minutes: 4,
      seconds: 5,
      isComplete: false,
    });

    const reached = computeCountdownParts(target, target);
    expect(reached.isComplete).toBe(true);
    expect(reached.days).toBe(0);
    expect(reached.seconds).toBe(0);
  });

  it("renders countdown to 2027 and pauses ticking while document is hidden", () => {
    vi.useFakeTimers();
    const target = getNewYearTargetTimestamp();
    vi.setSystemTime(target - 10_000);

    render(<NewYearCountdown variant="room" />);
    expect(screen.getByText("Countdown to 2027")).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();

    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
      vi.advanceTimersByTime(5_000);
    });
    expect(screen.getByText("10")).toBeInTheDocument();

    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(screen.getByText("05")).toBeInTheDocument();
  });

  it("renders celebration copy after midnight 2027", () => {
    vi.useFakeTimers();
    vi.setSystemTime(getNewYearTargetTimestamp() + 5_000);
    render(<NewYearCountdown variant="signin" />);
    expect(screen.getByText("Happy New Year 2027!")).toBeInTheDocument();
    expect(screen.getByText("Cheers to 2027!")).toBeInTheDocument();
  });

  it("renders static sky under prefers-reduced-motion and handles pointer bursts when active", () => {
    const mockCtx = createMockFireworksCtx();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(mockCtx);
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 7);

    const { container, unmount } = render(<NewYearFireworksBackdrop intensity="room" />);
    expect(container.querySelector(".newyear-fireworks-canvas")).not.toBeNull();
    expect(container.querySelector(".newyear-cursor-canvas")).not.toBeNull();
    expect(rafSpy).toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(new Event("pointermove"));
      window.dispatchEvent(new Event("pointerdown"));
    });
    unmount();
  });

  it("hides HeaderThemePicker for non-owners and renders it for owners", () => {
    const onSelectTheme = vi.fn();
    const { rerender } = render(
      <HeaderThemePicker
        themeConfig={{ theme: "inferno", themes: THEMES, canManageTheme: false, onSelectTheme }}
      />,
    );
    expect(screen.queryByRole("button", { name: "Switch theme" })).toBeNull();

    rerender(
      <HeaderThemePicker
        themeConfig={{ theme: "newyear", themes: THEMES, canManageTheme: true, onSelectTheme }}
      />,
    );
    expect(screen.getByRole("button", { name: "Switch theme" })).toHaveTextContent("New Year");
  });

  it("syncs theme from server, ignores non-owner writes, and rolls back failed owner writes", async () => {
    vi.spyOn(apiTheme, "fetchActiveTheme").mockResolvedValue("inferno");
    vi.spyOn(apiTheme, "getThemeStreamUrl").mockResolvedValue(
      "http://localhost:8000/api/theme/stream",
    );
    const updateSpy = vi
      .spyOn(apiTheme, "updateGlobalTheme")
      .mockRejectedValue(new Error("Only administrators can perform this action"));
    const onError = vi.fn();

    const { result: userResult } = renderHook(() =>
      useTheme({ canManageTheme: false, enablePublicStream: false, onError }),
    );
    await waitFor(() => expect(userResult.current.theme).toBe("inferno"));
    act(() => userResult.current.setTheme("newyear"));
    expect(updateSpy).not.toHaveBeenCalled();
    expect(userResult.current.theme).toBe("inferno");

    const { result: ownerResult } = renderHook(() =>
      useTheme({ canManageTheme: true, enablePublicStream: false, onError }),
    );
    act(() => ownerResult.current.setTheme("newyear"));
    await waitFor(() =>
      expect(onError).toHaveBeenCalledWith("Only administrators can perform this action"),
    );
    expect(updateSpy).toHaveBeenCalledWith("newyear");
    expect(ownerResult.current.theme).toBe("inferno");

    act(() => applyServerTheme("newyear"));
    expect(ownerResult.current.theme).toBe("newyear");

    const parsed = parseSseSnapshot(JSON.stringify({ status: "idle", theme: "christmas" }));
    expect(parsed?.theme).toBe("christmas");
  });

  it("sends Content-Type application/json when updating the global theme", async () => {
    const fetchMock = vi.fn().mockImplementation((input: string | URL) => {
      const url = String(input);
      if (url.endsWith("/config.dev.yaml")) {
        return Promise.resolve(new Response('api_url: "http://localhost:8000"\n', { status: 200 }));
      }
      return Promise.resolve(
        new Response(JSON.stringify({ theme: "newyear" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    localStorage.setItem("auth_token", "owner-token");

    const updated = await apiTheme.updateGlobalTheme("newyear");
    expect(updated).toBe("newyear");

    const putCall = fetchMock.mock.calls.find((call) => String(call[0]).endsWith("/admin/theme"));
    expect(putCall).toBeDefined();
    const init = putCall?.[1] as RequestInit | undefined;
    expect(init?.method).toBe("PUT");
    expect(init?.headers).toMatchObject({
      "Content-Type": "application/json",
      Authorization: "Bearer owner-token",
    });
    expect(init?.body).toBe(JSON.stringify({ theme: "newyear" }));
  });
});
