import { memo, useEffect, useRef } from "react";
import {
  NewYearFireworksEngine,
  type FireworksIntensity,
} from "@/components/themes/NewYearFireworksEngine";

const FRAME_INTERVAL_MS = 20;
const CURSOR_TRAIL_THROTTLE_MS = 28;
const CANVAS_RESOLUTION_SCALE = 1;
const MIN_CANVAS_WIDTH_PX = 320;
const MIN_CANVAS_HEIGHT_PX = 240;
const MS_PER_SECOND = 1000;
const INITIAL_DT_SECONDS = 0.02;
const FALLBACK_TICK_DT_SECONDS = 0.02;

interface FireworksCanvasSet {
  ambient: HTMLCanvasElement;
  cursor: HTMLCanvasElement;
  ambientCtx: CanvasRenderingContext2D;
  cursorCtx: CanvasRenderingContext2D;
}

function sizeCanvas(canvas: HTMLCanvasElement): { width: number; height: number } {
  const width = Math.max(
    MIN_CANVAS_WIDTH_PX,
    Math.round(window.innerWidth * CANVAS_RESOLUTION_SCALE),
  );
  const height = Math.max(
    MIN_CANVAS_HEIGHT_PX,
    Math.round(window.innerHeight * CANVAS_RESOLUTION_SCALE),
  );
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return { width, height };
}

function toCanvasCoords(clientX: number, clientY: number): { x: number; y: number } {
  return {
    x: clientX * CANVAS_RESOLUTION_SCALE,
    y: clientY * CANVAS_RESOLUTION_SCALE,
  };
}

interface FireworksRuntimeState {
  prefersReduced: boolean;
  rafId: number | null;
  lastTimestamp: number;
  lastPointerSpawn: number;
  cursorDirty: boolean;
}

interface FireworksController {
  syncSize: () => void;
  startLoop: () => void;
  stopLoop: () => void;
  onPointerMove: (event: PointerEvent) => void;
  onPointerDown: (event: PointerEvent) => void;
  onMotionChange: (event: MediaQueryListEvent) => void;
  onVisibility: () => void;
}

function createPointerHandlers(
  engine: NewYearFireworksEngine,
  runtime: FireworksRuntimeState,
  startLoop: () => void,
) {
  const onPointerMove = (event: PointerEvent) => {
    if (document.hidden || runtime.prefersReduced || event.pointerType === "touch") {
      return;
    }
    const now = performance.now();
    if (now - runtime.lastPointerSpawn < CURSOR_TRAIL_THROTTLE_MS) {
      return;
    }
    runtime.lastPointerSpawn = now;
    const coords = toCanvasCoords(event.clientX, event.clientY);
    engine.spawnCursorSpark(coords.x, coords.y);
    runtime.cursorDirty = true;
    startLoop();
  };

  const onPointerDown = (event: PointerEvent) => {
    if (document.hidden || runtime.prefersReduced) {
      return;
    }
    const coords = toCanvasCoords(event.clientX, event.clientY);
    engine.spawnClickBurst(coords.x, coords.y);
    runtime.cursorDirty = true;
    startLoop();
  };

  return { onPointerMove, onPointerDown };
}

function syncFireworksSize(
  set: FireworksCanvasSet,
  engine: NewYearFireworksEngine,
  prefersReduced: boolean,
): void {
  const dims = sizeCanvas(set.ambient);
  sizeCanvas(set.cursor);
  engine.resize(dims.width, dims.height);
  if (prefersReduced) {
    engine.renderStaticSky(set.ambientCtx);
    set.cursorCtx.clearRect(0, 0, dims.width, dims.height);
    return;
  }
  engine.renderAmbientFrame(set.ambientCtx, INITIAL_DT_SECONDS);
}

function createFireworksController(
  set: FireworksCanvasSet,
  intensity: FireworksIntensity,
  initialReducedMotion: boolean,
): FireworksController {
  const engine = new NewYearFireworksEngine(intensity);
  const runtime: FireworksRuntimeState = {
    prefersReduced: initialReducedMotion,
    rafId: null,
    lastTimestamp: 0,
    lastPointerSpawn: 0,
    cursorDirty: false,
  };

  const syncSize = () => syncFireworksSize(set, engine, runtime.prefersReduced);

  const stopLoop = () => {
    if (runtime.rafId === null) {
      return;
    }
    window.cancelAnimationFrame(runtime.rafId);
    runtime.rafId = null;
  };

  const tick = (now: number) => {
    if (document.hidden || runtime.prefersReduced) {
      runtime.rafId = null;
      return;
    }
    if (now - runtime.lastTimestamp >= FRAME_INTERVAL_MS) {
      const dt =
        runtime.lastTimestamp > 0
          ? (now - runtime.lastTimestamp) / MS_PER_SECOND
          : FALLBACK_TICK_DT_SECONDS;
      runtime.lastTimestamp = now;
      engine.renderAmbientFrame(set.ambientCtx, dt);
      if (runtime.cursorDirty || engine.hasCursorParticles()) {
        engine.renderCursorFrame(set.cursorCtx, dt);
        runtime.cursorDirty = engine.hasCursorParticles();
      }
    }
    runtime.rafId = window.requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (runtime.rafId !== null || document.hidden || runtime.prefersReduced) {
      return;
    }
    runtime.lastTimestamp = 0;
    runtime.rafId = window.requestAnimationFrame(tick);
  };

  const onMotionChange = (event: MediaQueryListEvent) => {
    runtime.prefersReduced = event.matches;
    if (runtime.prefersReduced) {
      stopLoop();
      syncSize();
      return;
    }
    syncSize();
    startLoop();
  };

  const onVisibility = () => {
    if (document.hidden) {
      stopLoop();
    } else {
      startLoop();
    }
  };

  return {
    syncSize,
    startLoop,
    stopLoop,
    ...createPointerHandlers(engine, runtime, startLoop),
    onMotionChange,
    onVisibility,
  };
}

function bindFireworksCanvases(
  ambient: HTMLCanvasElement,
  cursor: HTMLCanvasElement,
  intensity: FireworksIntensity,
): () => void {
  const ambientCtx = ambient.getContext("2d");
  const cursorCtx = cursor.getContext("2d");
  if (!ambientCtx || !cursorCtx) {
    return () => {};
  }

  const reduceMotionQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ctrl = createFireworksController(
    { ambient, cursor, ambientCtx, cursorCtx },
    intensity,
    reduceMotionQuery?.matches ?? false,
  );

  ctrl.syncSize();
  ctrl.startLoop();

  window.addEventListener("resize", ctrl.syncSize);
  window.addEventListener("pointermove", ctrl.onPointerMove, { passive: true });
  window.addEventListener("pointerdown", ctrl.onPointerDown, { passive: true });
  document.addEventListener("visibilitychange", ctrl.onVisibility);
  reduceMotionQuery?.addEventListener?.("change", ctrl.onMotionChange);

  return () => {
    ctrl.stopLoop();
    window.removeEventListener("resize", ctrl.syncSize);
    window.removeEventListener("pointermove", ctrl.onPointerMove);
    window.removeEventListener("pointerdown", ctrl.onPointerDown);
    document.removeEventListener("visibilitychange", ctrl.onVisibility);
    reduceMotionQuery?.removeEventListener?.("change", ctrl.onMotionChange);
  };
}

export const NewYearFireworksBackdrop = memo(function NewYearFireworksBackdrop({
  intensity = "room",
}: {
  intensity?: FireworksIntensity;
}) {
  const ambientRef = useRef<HTMLCanvasElement>(null);
  const cursorRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ambient = ambientRef.current;
    const cursor = cursorRef.current;
    if (!ambient || !cursor || typeof window === "undefined") {
      return undefined;
    }
    return bindFireworksCanvases(ambient, cursor, intensity);
  }, [intensity]);

  return (
    <>
      <div
        className={`newyear-fireworks-layer${intensity === "signin" ? " is-signin" : ""}`}
        aria-hidden="true"
      >
        <canvas ref={ambientRef} className="newyear-fireworks-canvas" />
      </div>
      <canvas ref={cursorRef} className="newyear-cursor-canvas" aria-hidden="true" />
    </>
  );
});

export const NewYearGarlandDivider = memo(function NewYearGarlandDivider() {
  return (
    <div className="newyear-divider" aria-hidden="true">
      <div className="newyear-garland-line" />
    </div>
  );
});

export const NewYearGoldRim = memo(function NewYearGoldRim({
  variant = "card",
}: {
  variant?: "card" | "modal";
}) {
  return (
    <span
      className={`newyear-card-rim${variant === "modal" ? " is-modal" : ""}`}
      aria-hidden="true"
    />
  );
});

export const NewYearCornerStarburst = memo(function NewYearCornerStarburst() {
  return (
    <svg className="newyear-corner-star" viewBox="0 0 36 36" aria-hidden="true">
      <path
        d="M18 2 L21 15 L34 18 L21 21 L18 34 L15 21 L2 18 L15 15 Z"
        fill="#FFD970"
        stroke="#070B18"
        strokeWidth="1"
      />
      <circle cx="18" cy="18" r="3" fill="#FFF7D6" />
      <circle cx="7" cy="8" r="1.8" fill="#5CE1E6" />
      <circle cx="29" cy="9" r="1.6" fill="#FF6B9D" />
    </svg>
  );
});

export const NewYearFooterSpark = memo(function NewYearFooterSpark() {
  return (
    <svg className="newyear-footer-spark" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2 L14.2 9.8 L22 12 L14.2 14.2 L12 22 L9.8 14.2 L2 12 L9.8 9.8 Z"
        fill="#FFD970"
      />
      <circle cx="12" cy="12" r="2.4" fill="#FFF7D6" />
    </svg>
  );
});

export const MidnightVinylRecord = memo(function MidnightVinylRecord() {
  return (
    <div className="newyear-vinyl-wrap" aria-hidden="true">
      <svg viewBox="0 0 160 160" className="w-full h-full">
        <defs>
          <radialGradient id="nyVinylCore" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#FFF7D6" />
            <stop offset="0.45" stopColor="#FFD970" />
            <stop offset="0.82" stopColor="#9A6F18" />
            <stop offset="1" stopColor="#261C0A" />
          </radialGradient>
        </defs>
        <circle cx="80" cy="80" r="62" fill="#0B1124" stroke="#36487A" strokeWidth="2.5" />
        <circle cx="80" cy="80" r="50" fill="none" stroke="#1E2B52" strokeWidth="1.4" />
        <circle
          cx="80"
          cy="80"
          r="39"
          fill="none"
          stroke="#2A3B6E"
          strokeWidth="1.2"
          strokeDasharray="16 8 6 12"
        />
        <circle
          cx="80"
          cy="80"
          r="29"
          fill="none"
          stroke="#FFD970"
          strokeOpacity="0.5"
          strokeWidth="1.2"
        />
        <circle cx="80" cy="80" r="21" fill="url(#nyVinylCore)" />
        <circle cx="80" cy="80" r="6" fill="#060913" />
        <path
          d="M124 30 L126.5 37.5 L134 40 L126.5 42.5 L124 50 L121.5 42.5 L114 40 L121.5 37.5 Z"
          fill="#5CE1E6"
        />
        <circle cx="34" cy="46" r="3" fill="#FF6B9D" />
      </svg>
    </div>
  );
});

export const NewYearEmptyQueue = memo(function NewYearEmptyQueue() {
  return (
    <svg className="newyear-empty-art" viewBox="0 0 120 104" aria-hidden="true">
      <circle cx="52" cy="56" r="36" fill="#0E162E" stroke="#304378" strokeWidth="2" />
      <circle cx="52" cy="56" r="25" fill="none" stroke="#22315E" strokeWidth="1.4" />
      <circle
        cx="52"
        cy="56"
        r="14"
        fill="#FFD970"
        fillOpacity="0.18"
        stroke="#FFD970"
        strokeWidth="1.6"
      />
      <circle cx="52" cy="56" r="4.5" fill="#060913" />
      <path d="M88 18 L92 31 L105 35 L92 39 L88 52 L84 39 L71 35 L84 31 Z" fill="#FFD970" />
      <circle cx="88" cy="35" r="3" fill="#FFF7D6" />
      <circle cx="102" cy="18" r="2.8" fill="#5CE1E6" />
      <circle cx="72" cy="19" r="2.4" fill="#FF6B9D" />
    </svg>
  );
});

export const NewYearSignInTagline = memo(function NewYearSignInTagline() {
  return (
    <div className="signin-newyear-tagline" aria-hidden="true">
      <span>Cheers to 2027 · Music brings us together.</span>
    </div>
  );
});
