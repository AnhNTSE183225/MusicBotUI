import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { YoutubeCookiesPanel } from "@/components/music-room/YoutubeCookiesPanel";
import * as cookiesApi from "@/lib/youtube-cookies-api";

vi.mock("@/lib/youtube-cookies-api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/youtube-cookies-api")>(
    "@/lib/youtube-cookies-api",
  );
  return {
    ...actual,
    uploadYoutubeCookies: vi.fn(),
    verifyYoutubeCookies: vi.fn(),
    deleteYoutubeCookies: vi.fn(),
  };
});

describe("YoutubeCookiesPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("displays expired alert and saves + verifies refreshed cookies", async () => {
    const expiredStatus: cookiesApi.YoutubeCookieStatus = {
      state: "expired",
      cookie_count: 4,
      updated_at: 1_700_000_000,
      earliest_auth_expiry: 1_700_000_100,
      last_error: "YouTube rate-limited or bot-checked this server (HTTP 429).",
      last_error_at: 1_700_000_500,
      last_verified_at: null,
    };

    const healthyStatus: cookiesApi.YoutubeCookieStatus = {
      state: "healthy",
      cookie_count: 6,
      updated_at: 1_900_000_000,
      earliest_auth_expiry: 1_999_999_999,
      last_error: null,
      last_error_at: null,
      last_verified_at: 1_900_000_000,
    };

    vi.mocked(cookiesApi.uploadYoutubeCookies).mockResolvedValue({
      verified: true,
      message: "YouTube cookies verified live with yt-dlp!",
      status: healthyStatus,
    });

    const onUpdated = vi.fn();
    render(<YoutubeCookiesPanel status={expiredStatus} onStatusUpdated={onUpdated} />);

    expect(screen.getByText("Expired / Action needed")).toBeInTheDocument();
    expect(screen.getByText(/rate-limited or bot-checked/i)).toBeInTheDocument();

    const textarea = screen.getByLabelText(/YouTube cookies content/i);
    fireEvent.change(textarea, {
      target: {
        value: "# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t1999999999\tSID\tabc",
      },
    });

    fireEvent.click(screen.getByRole("button", { name: /Save & Verify/i }));

    await waitFor(() => {
      expect(cookiesApi.uploadYoutubeCookies).toHaveBeenCalledTimes(1);
      expect(onUpdated).toHaveBeenCalledWith(healthyStatus);
      expect(screen.getByText(/verified live with yt-dlp/i)).toBeInTheDocument();
    });
  });
});
