/**
 * Lightweight artwork dominant-color sampler (zero live CSS blur).
 * Draws the artwork onto a tiny 16×16 offscreen canvas once per URL and caches
 * the sampled RGB palette so `.ambient-art` can use a pure CSS radial-gradient.
 */

import type { ThemeId } from "@/lib/theme";

export interface AmbientPalette {
  primary: string;
  secondary: string;
}

const DEFAULT_PALETTE: AmbientPalette = {
  primary: "rgb(22, 130, 82)",
  secondary: "rgb(38, 62, 118)",
};

const CORS_LESS_THUMBNAIL_HOSTS = new Set([
  "i.ytimg.com",
  "img.youtube.com",
  "lh3.googleusercontent.com",
]);

const FALLBACK_PALETTES: readonly AmbientPalette[] = [
  DEFAULT_PALETTE,
  { primary: "rgb(148, 52, 42)", secondary: "rgb(68, 38, 92)" },
  { primary: "rgb(42, 98, 146)", secondary: "rgb(28, 112, 102)" },
  { primary: "rgb(138, 86, 36)", secondary: "rgb(82, 46, 88)" },
  { primary: "rgb(88, 56, 138)", secondary: "rgb(36, 92, 126)" },
];

const HASH_MULTIPLIER = 31;

const paletteCache = new Map<string, AmbientPalette>();

function isCorsLessImageHost(url: string): boolean {
  try {
    const parsed = new URL(url, window.location.origin);
    return CORS_LESS_THUMBNAIL_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function deriveFallbackPalette(seed: string): AmbientPalette {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * HASH_MULTIPLIER + seed.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length] ?? DEFAULT_PALETTE;
}

function boostColor(r: number, g: number, b: number): string {
  const avg = (r + g + b) / 3;
  const sat = 1.25;
  const nr = Math.max(0, Math.min(255, Math.round(avg + (r - avg) * sat)));
  const ng = Math.max(0, Math.min(255, Math.round(avg + (g - avg) * sat)));
  const nb = Math.max(0, Math.min(255, Math.round(avg + (b - avg) * sat)));
  return `rgb(${nr}, ${ng}, ${nb})`;
}

function computePaletteFromPixels(data: Uint8ClampedArray, size: number): AmbientPalette {
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  let c1 = 0;
  let r2 = 0;
  let g2 = 0;
  let b2 = 0;
  let c2 = 0;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      if ((data[i + 3] ?? 0) < 128) continue;
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luma < 18 || luma > 240) continue;
      if (x + y < size) {
        r1 += r;
        g1 += g;
        b1 += b;
        c1++;
      } else {
        r2 += r;
        g2 += g;
        b2 += b;
        c2++;
      }
    }
  }

  const primary = c1 > 0 ? boostColor(r1 / c1, g1 / c1, b1 / c1) : DEFAULT_PALETTE.primary;
  let secondary = DEFAULT_PALETTE.secondary;
  if (c2 > 0) {
    secondary = boostColor(r2 / c2, g2 / c2, b2 / c2);
  } else if (c1 > 0) {
    secondary = primary;
  }
  return { primary, secondary };
}

function sampleImagePalette(img: HTMLImageElement): AmbientPalette {
  const size = 16;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return DEFAULT_PALETTE;
  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  return computePaletteFromPixels(data, size);
}

export function getCachedAmbientPalette(url: string | null | undefined): AmbientPalette {
  if (!url) return DEFAULT_PALETTE;
  return paletteCache.get(url) ?? DEFAULT_PALETTE;
}

export function sampleAmbientPalette(
  url: string | null | undefined,
  onReady: (palette: AmbientPalette) => void,
): () => void {
  if (!url || typeof window === "undefined" || typeof document === "undefined") {
    onReady(DEFAULT_PALETTE);
    return () => {};
  }

  const cached = paletteCache.get(url);
  if (cached) {
    onReady(cached);
    return () => {};
  }

  // YouTube/Google image CDNs omit Access-Control-Allow-Origin headers; avoid triggering browser CORS errors.
  if (isCorsLessImageHost(url)) {
    const palette = deriveFallbackPalette(url);
    paletteCache.set(url, palette);
    onReady(palette);
    return () => {};
  }

  let cancelled = false;
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.decoding = "async";

  const handleLoad = () => {
    if (cancelled) return;
    try {
      const palette = sampleImagePalette(img);
      paletteCache.set(url, palette);
      onReady(palette);
    } catch {
      paletteCache.set(url, DEFAULT_PALETTE);
      onReady(DEFAULT_PALETTE);
    }
  };

  const handleError = () => {
    if (cancelled) return;
    onReady(DEFAULT_PALETTE);
  };

  img.addEventListener("load", handleLoad);
  img.addEventListener("error", handleError);
  img.src = url;

  return () => {
    cancelled = true;
    img.removeEventListener("load", handleLoad);
    img.removeEventListener("error", handleError);
  };
}

export function buildAmbientGradient(palette: AmbientPalette, theme: ThemeId = "inferno"): string {
  if (theme === "newyear") {
    // Lovable midnight-countdown atmospheric haze pools: gold (left), cyan (top-right), magenta (mid-bottom)
    return [
      "radial-gradient(46% 52% at 6% 24%, rgba(242, 201, 107, 0.24), transparent 68%)",
      "radial-gradient(48% 50% at 94% 12%, rgba(79, 211, 224, 0.24), transparent 68%)",
      "radial-gradient(42% 44% at 54% 82%, rgba(224, 79, 154, 0.2), transparent 68%)",
    ].join(", ");
  }
  if (theme === "christmas") {
    // Keep the room reading as "Evergreen night" first, with album art blended subtly as a tint
    return `radial-gradient(62% 58% at 24% 18%, color-mix(in srgb, ${palette.primary} 18%, rgb(20, 62, 46)), transparent 72%), radial-gradient(58% 52% at 76% 12%, color-mix(in srgb, ${palette.secondary} 14%, rgb(13, 38, 30)), transparent 70%)`;
  }
  if (theme === "inferno") {
    // Keep the room reading as "Obsidian forge" with warm crimson-amber hearth tint blended subtly
    return `radial-gradient(64% 58% at 22% 16%, color-mix(in srgb, ${palette.primary} 16%, rgb(104, 24, 10)), transparent 74%), radial-gradient(56% 52% at 78% 14%, color-mix(in srgb, ${palette.secondary} 12%, rgb(62, 16, 8)), transparent 72%)`;
  }
  return `radial-gradient(62% 58% at 24% 18%, color-mix(in srgb, ${palette.primary} 38%, transparent), transparent 72%), radial-gradient(58% 52% at 76% 12%, color-mix(in srgb, ${palette.secondary} 32%, transparent), transparent 70%)`;
}
