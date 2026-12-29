import { memo, useEffect, useRef } from "react";
import { InfernoFireEngine, type FireIntensity } from "@/components/themes/InfernoFireEngine";
import { useDocumentHidden } from "@/lib/theme";

interface EmberSpec {
  left: string;
  width: number;
  height: number;
  duration: string;
  delay: string;
  drift: string;
  opacity: number;
  tone: "gold" | "lava" | "hot";
}

// Lean deterministic pool of 10 compositor-only rising spark streaks (keeps --disable-gpu style recalc well under budget).
const RISING_EMBERS: readonly EmberSpec[] = [
  {
    left: "4%",
    width: 2,
    height: 10,
    duration: "7.8s",
    delay: "-1.2s",
    drift: "18px",
    opacity: 0.72,
    tone: "hot",
  },
  {
    left: "12%",
    width: 3,
    height: 12,
    duration: "7.1s",
    delay: "-2.9s",
    drift: "-16px",
    opacity: 0.66,
    tone: "gold",
  },
  {
    left: "22%",
    width: 2,
    height: 8,
    duration: "10.2s",
    delay: "-5.4s",
    drift: "16px",
    opacity: 0.52,
    tone: "lava",
  },
  {
    left: "34%",
    width: 2,
    height: 7,
    duration: "11.4s",
    delay: "-7.8s",
    drift: "-14px",
    opacity: 0.42,
    tone: "gold",
  },
  {
    left: "48%",
    width: 2,
    height: 9,
    duration: "9.5s",
    delay: "-3.1s",
    drift: "18px",
    opacity: 0.44,
    tone: "hot",
  },
  {
    left: "61%",
    width: 2,
    height: 8,
    duration: "10.8s",
    delay: "-6.5s",
    drift: "-16px",
    opacity: 0.46,
    tone: "lava",
  },
  {
    left: "73%",
    width: 2,
    height: 10,
    duration: "8.2s",
    delay: "-0.9s",
    drift: "20px",
    opacity: 0.58,
    tone: "gold",
  },
  {
    left: "83%",
    width: 3,
    height: 11,
    duration: "7.3s",
    delay: "-4.2s",
    drift: "-18px",
    opacity: 0.66,
    tone: "hot",
  },
  {
    left: "91%",
    width: 2,
    height: 12,
    duration: "7.6s",
    delay: "-2.1s",
    drift: "16px",
    opacity: 0.72,
    tone: "gold",
  },
  {
    left: "96%",
    width: 2,
    height: 8,
    duration: "9.2s",
    delay: "-5.8s",
    drift: "-14px",
    opacity: 0.64,
    tone: "lava",
  },
];

const FRAME_INTERVAL_MS = 50; // ~20 FPS cinema flame cadence keeps --disable-gpu CPU load crisp & low.
const DEFAULT_FIREWALL_HEIGHT_PX = 140;
const CANVAS_RESOLUTION_SCALE = 0.5; // Backing store scaled 0.5x; CSS upscales smoothly while cutting CPU Skia pixel fill 4x.
const MIN_CANVAS_WIDTH_PX = 240;
const MIN_CANVAS_HEIGHT_PX = 64;
const INITIAL_FRAME_DT_SECONDS = 0.04;
const FALLBACK_TICK_DT_SECONDS = 0.05;

interface FireWallHandlers {
  syncSize: () => void;
  onVisibility: () => void;
  onPageShow: () => void;
  onContextLost: (event: Event) => void;
  onContextRestored: () => void;
  onMotionChange: (e: MediaQueryListEvent) => void;
  stopLoop: () => void;
}

function attachFireWallListeners(
  canvas: HTMLCanvasElement,
  reduceMotionQuery: MediaQueryList | undefined,
  handlers: FireWallHandlers,
): () => void {
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(handlers.syncSize) : null;
  ro?.observe(canvas);
  window.addEventListener("resize", handlers.syncSize);
  window.addEventListener("pageshow", handlers.onPageShow);
  document.addEventListener("visibilitychange", handlers.onVisibility);
  canvas.addEventListener("contextlost", handlers.onContextLost);
  canvas.addEventListener("contextrestored", handlers.onContextRestored);
  reduceMotionQuery?.addEventListener?.("change", handlers.onMotionChange);

  return () => {
    handlers.stopLoop();
    ro?.disconnect();
    window.removeEventListener("resize", handlers.syncSize);
    window.removeEventListener("pageshow", handlers.onPageShow);
    document.removeEventListener("visibilitychange", handlers.onVisibility);
    canvas.removeEventListener("contextlost", handlers.onContextLost);
    canvas.removeEventListener("contextrestored", handlers.onContextRestored);
    reduceMotionQuery?.removeEventListener?.("change", handlers.onMotionChange);
  };
}

function syncFireWallDimensions(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  engine: InfernoFireEngine,
  prefersReduced: boolean,
): void {
  const rect = canvas.getBoundingClientRect();
  const cssW = Math.max(1, Math.round(rect.width || window.innerWidth));
  const cssH = Math.max(1, Math.round(rect.height || DEFAULT_FIREWALL_HEIGHT_PX));
  const backingW = Math.max(MIN_CANVAS_WIDTH_PX, Math.round(cssW * CANVAS_RESOLUTION_SCALE));
  const backingH = Math.max(MIN_CANVAS_HEIGHT_PX, Math.round(cssH * CANVAS_RESOLUTION_SCALE));
  if (canvas.width !== backingW || canvas.height !== backingH) {
    canvas.width = backingW;
    canvas.height = backingH;
  }
  engine.resize(backingW, backingH, ctx);
  if (prefersReduced) engine.renderStaticGlow(ctx);
  else engine.renderFrame(ctx, INITIAL_FRAME_DT_SECONDS);
}

function bindFireWallCanvas(canvas: HTMLCanvasElement, intensity: FireIntensity): () => void {
  let ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  const engine = new InfernoFireEngine(intensity);
  const reduceMotionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  let prefersReduced = reduceMotionQuery?.matches ?? false;
  let rafId: number | null = null;
  let lastTimestamp = 0;

  const syncSize = () => {
    if (ctx) syncFireWallDimensions(canvas, ctx, engine, prefersReduced);
  };

  const stopLoop = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const tick = (now: number) => {
    if (document.hidden || prefersReduced || !ctx) {
      rafId = null;
      return;
    }
    if (now - lastTimestamp >= FRAME_INTERVAL_MS) {
      const dt = lastTimestamp > 0 ? (now - lastTimestamp) / 1000 : FALLBACK_TICK_DT_SECONDS;
      lastTimestamp = now;
      engine.renderFrame(ctx, dt);
    }
    rafId = window.requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (rafId !== null || document.hidden || prefersReduced || !ctx) return;
    lastTimestamp = 0;
    rafId = window.requestAnimationFrame(tick);
  };

  syncSize();
  startLoop();

  return attachFireWallListeners(canvas, reduceMotionQuery, {
    syncSize,
    stopLoop,
    onVisibility: () => {
      if (document.hidden) stopLoop();
      else startLoop();
    },
    onPageShow: () => {
      if (!document.hidden) {
        syncSize();
        startLoop();
      }
    },
    onContextLost: (event) => {
      event.preventDefault();
      stopLoop();
    },
    onContextRestored: () => {
      ctx = canvas.getContext("2d");
      if (!ctx) return;
      engine.resetContext(ctx);
      syncSize();
      startLoop();
    },
    onMotionChange: (e) => {
      prefersReduced = e.matches;
      if (prefersReduced) {
        stopLoop();
        syncSize();
      } else {
        syncSize();
        startLoop();
      }
    },
  });
}

export const InfernoFireWall = memo(function InfernoFireWall({
  intensity = "room",
}: {
  intensity?: FireIntensity;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return undefined;
    return bindFireWallCanvas(canvas, intensity);
  }, [intensity]);

  return (
    <div
      className={`inferno-firewall${intensity === "signin" ? " is-signin" : ""}`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="inferno-firewall-canvas" />
    </div>
  );
});

export const RisingEmbers = memo(function RisingEmbers() {
  const hidden = useDocumentHidden();

  return (
    <div className={`inferno-embers-layer${hidden ? " is-paused" : ""}`} aria-hidden="true">
      {RISING_EMBERS.map((e, i) => (
        <span
          key={i}
          className={`inferno-ember is-${e.tone}`}
          style={{
            left: e.left,
            width: `${e.width}px`,
            height: `${e.height}px`,
            opacity: e.opacity,
            animationDuration: e.duration,
            animationDelay: e.delay,
            ["--inferno-drift" as string]: e.drift,
          }}
        />
      ))}
    </div>
  );
});

export const MoltenCrackDivider = memo(function MoltenCrackDivider() {
  return (
    <div className="inferno-seam" aria-hidden="true">
      <div className="inferno-seam-core" />
      <div className="inferno-seam-pulse" />
    </div>
  );
});

export const ForgeRim = memo(function ForgeRim({
  variant = "card",
}: {
  variant?: "card" | "modal";
}) {
  return (
    <span
      className={`inferno-forge-rim${variant === "modal" ? " is-modal" : ""}`}
      aria-hidden="true"
    />
  );
});

export const EmberGlowFooter = memo(function EmberGlowFooter() {
  return (
    <svg className="inferno-footer-glyph" viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id="infFooterFlame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#D9260E" />
          <stop offset="0.55" stopColor="#FF5A1F" />
          <stop offset="1" stopColor="#FFD166" />
        </linearGradient>
      </defs>
      <path
        d="M12.2 2.2C14.8 6.4 18.6 9.3 18.2 14.3C17.9 18.1 15.2 21.1 12 21.6C8.6 21.2 5.9 18.2 5.8 14.4C5.7 11.7 7.1 9.5 8.5 8C8.3 9.9 9.2 11 10.1 11.2C9.5 8.1 10.6 4.8 12.2 2.2Z"
        fill="url(#infFooterFlame)"
      />
      <path
        d="M12.1 10.5C13.6 12.5 14.6 14.1 14.4 16.3C14.2 18 13.2 19.2 12 19.5C10.8 19.2 9.8 18 9.7 16.3C9.6 14.7 10.7 12.8 12.1 10.5Z"
        fill="#FFF2BD"
      />
    </svg>
  );
});

export const InfernoCornerSigil = memo(function InfernoCornerSigil() {
  return (
    <svg className="inferno-corner-sigil" viewBox="0 0 40 32" aria-hidden="true">
      <path
        d="M5 28L13 12L20 22L27 10L35 28Z"
        fill="#2A110C"
        stroke="#FF5A1F"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M19.8 2C21.8 6 24.4 8.2 24 11.8C23.7 14.3 22 16 20 16.3C18 16 16.4 14.3 16.2 11.8C16 8.4 18.1 6.2 19.8 2Z"
        fill="#FFB23E"
      />
      <path
        d="M20 7.6C21 9.2 21.8 10.5 21.6 12.1C21.4 13.3 20.8 14.1 20 14.3C19.2 14.1 18.5 13.3 18.4 12.1C18.3 10.6 19.1 9.3 20 7.6Z"
        fill="#FFF2BD"
      />
    </svg>
  );
});

export const ForgedVinylRecord = memo(function ForgedVinylRecord() {
  return (
    <div className="inferno-vinyl-wrap" aria-hidden="true">
      <svg viewBox="0 0 160 160" className="w-full h-full">
        <defs>
          <radialGradient id="infVinylCore" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#FFF2BD" />
            <stop offset="0.38" stopColor="#FFB23E" />
            <stop offset="0.72" stopColor="#FF4D1F" />
            <stop offset="1" stopColor="#7A1308" />
          </radialGradient>
        </defs>
        <circle cx="80" cy="80" r="62" fill="#130907" stroke="#4D1E14" strokeWidth="2.5" />
        <circle cx="80" cy="80" r="50" fill="none" stroke="#2D120C" strokeWidth="1.4" />
        <circle
          cx="80"
          cy="80"
          r="39"
          fill="none"
          stroke="#451A10"
          strokeWidth="1.2"
          strokeDasharray="18 7 8 11"
        />
        <circle
          cx="80"
          cy="80"
          r="29"
          fill="none"
          stroke="#FF5A1F"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        <path
          d="M28 52L46 61L54 71M132 106L112 96L103 87"
          fill="none"
          stroke="#FF5A1F"
          strokeOpacity="0.65"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="80" cy="80" r="21" fill="url(#infVinylCore)" />
        <circle cx="80" cy="80" r="6" fill="#0B0605" />
      </svg>
    </div>
  );
});

export const InfernoEmptyQueue = memo(function InfernoEmptyQueue() {
  return (
    <svg className="inferno-empty-art" viewBox="0 0 120 104" aria-hidden="true">
      <defs>
        <linearGradient id="infEmptyFlame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#B81D0A" />
          <stop offset="0.55" stopColor="#FF5A1F" />
          <stop offset="1" stopColor="#FFD166" />
        </linearGradient>
      </defs>
      <circle cx="52" cy="56" r="36" fill="#1B0D0A" stroke="#4E1F14" strokeWidth="2" />
      <circle cx="52" cy="56" r="26" fill="none" stroke="#36160E" strokeWidth="1.4" />
      <circle
        cx="52"
        cy="56"
        r="14"
        fill="#FF4D1F"
        fillOpacity="0.22"
        stroke="#FF5A1F"
        strokeWidth="1.6"
      />
      <circle cx="52" cy="56" r="4.5" fill="#0B0605" />
      <path
        d="M84 14C90 25 99 33 97 46C95 57 88 64 80 65C71 64 65 56 65 46C65 39 69 33 73 28C72 34 75 37 77 38C76 29 79 21 84 14Z"
        fill="url(#infEmptyFlame)"
      />
      <path
        d="M82.5 34C86.2 40 89 44.5 88.5 50.5C88 55 85 58 81.5 59C78 58 75 55 75 50.5C75 45.5 78.5 40.5 82.5 34Z"
        fill="#FFF2BD"
      />
    </svg>
  );
});
