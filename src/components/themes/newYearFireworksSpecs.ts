export type FireworksIntensity = "room" | "signin";
export type ShellKind = "chrysanthemum" | "willow" | "ring" | "crackle";

export interface Point {
  x: number;
  y: number;
}

interface SparkVisual {
  color: string;
  width: number;
  twinkle: boolean;
  maxTrail: number;
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  gravityScale: number;
  drag: number;
  visual: SparkVisual;
  trail: Point[];
}

export interface BurstFlash {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  isRing: boolean;
}

export interface ShellSpec {
  count: number;
  speedMin: number;
  speedRange: number;
  lifeMin: number;
  lifeRange: number;
  gravityScale: number;
  drag: number;
  width: number;
  trail: number;
  twinkle: boolean;
}

export const GOLD = "#F2C96B";
export const WARM_CORE = "#FFF7E0";
export const MAGENTA = "#E04F9A";
export const CYAN = "#4FD3E0";
export const HALF = 0.5;
export const TWO_PI = Math.PI * 2;
export const GRAVITY_PX_PER_SEC2 = 185;

const DRAG_REF_FPS = 60;
const SHELL_COLORS: readonly string[] = [GOLD, CYAN, MAGENTA, GOLD, CYAN, MAGENTA];
const SHELL_SEQUENCE: readonly ShellKind[] = ["chrysanthemum", "ring", "crackle", "willow"];

const FLASH_MAX_ALPHA = 0.28;
const RING_ALPHA_SCALE = 0.9;
const RING_DASH_A = 4;
const RING_DASH_B = 8;
const RING_LINE_WIDTH = 2.6;
const RING_GLOW_WIDTH = 6;
const RING_GLOW_ALPHA = 0.22;

const TWINKLE_START = 0.4;
const TWINKLE_FREQ = 38;
const TWINKLE_BASE = 0.52;
const TWINKLE_AMP = 0.48;
const HOT_CORE_PHASE = 0.24;
const OUTER_GLOW_WIDTH_MULT = 2.5;
const OUTER_GLOW_ALPHA = 0.26;
const INNER_CORE_ALPHA = 0.92;
const TIP_RADIUS_SCALE = 0.95;

const STATIC_RAYS = 40;
const STATIC_INNER_RATIO = 0.18;
const STATIC_RAY_ALPHA = 0.68;
const STATIC_RAY_WIDTH = 1.6;

export const SHELL_SPECS: Record<ShellKind, ShellSpec> = {
  willow: {
    count: 36,
    speedMin: 95,
    speedRange: 175,
    lifeMin: 1.45,
    lifeRange: 0.72,
    gravityScale: 1.45,
    drag: 0.974,
    width: 1.8,
    trail: 11,
    twinkle: true,
  },
  ring: {
    count: 32,
    speedMin: 215,
    speedRange: 26,
    lifeMin: 0.95,
    lifeRange: 0.36,
    gravityScale: 0.68,
    drag: 0.968,
    width: 2.1,
    trail: 7,
    twinkle: false,
  },
  crackle: {
    count: 36,
    speedMin: 112,
    speedRange: 205,
    lifeMin: 0.92,
    lifeRange: 0.52,
    gravityScale: 0.95,
    drag: 0.96,
    width: 1.9,
    trail: 8,
    twinkle: true,
  },
  chrysanthemum: {
    count: 44,
    speedMin: 128,
    speedRange: 228,
    lifeMin: 1.05,
    lifeRange: 0.58,
    gravityScale: 0.85,
    drag: 0.964,
    width: 2.0,
    trail: 9,
    twinkle: false,
  },
};

export function pickShellColor(seed: number): string {
  const index = Math.abs(Math.floor(seed)) % SHELL_COLORS.length;
  return SHELL_COLORS[index] ?? GOLD;
}

export function pickShellKind(seed: number): ShellKind {
  const index = Math.abs(Math.floor(seed)) % SHELL_SEQUENCE.length;
  return SHELL_SEQUENCE[index] ?? "chrysanthemum";
}

export function advanceSparkList(sparks: Spark[], dt: number): Spark[] {
  const remaining: Spark[] = [];
  for (const spark of sparks) {
    spark.life += dt;
    if (spark.life >= spark.maxLife) {
      continue;
    }
    spark.trail.push({ x: spark.x, y: spark.y });
    if (spark.trail.length > spark.visual.maxTrail) {
      spark.trail.shift();
    }
    const dragFactor = Math.pow(spark.drag, dt * DRAG_REF_FPS);
    spark.vx *= dragFactor;
    spark.vy = spark.vy * dragFactor + GRAVITY_PX_PER_SEC2 * spark.gravityScale * dt;
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
    remaining.push(spark);
  }
  return remaining;
}

export function advanceFlashList(flashes: BurstFlash[], dt: number): BurstFlash[] {
  const remaining: BurstFlash[] = [];
  for (const flash of flashes) {
    flash.life += dt;
    if (flash.life >= flash.maxLife) {
      continue;
    }
    const progress = flash.life / flash.maxLife;
    flash.radius = flash.maxRadius * (1 - (1 - progress) * (1 - progress));
    remaining.push(flash);
  }
  return remaining;
}

export function drawFlashList(ctx: CanvasRenderingContext2D, flashes: BurstFlash[]): void {
  for (const flash of flashes) {
    const progress = flash.life / flash.maxLife;
    const fade = Math.max(0, 1 - progress);
    if (flash.isRing) {
      ctx.save();
      ctx.strokeStyle = flash.color;
      ctx.globalAlpha = fade * RING_GLOW_ALPHA;
      ctx.lineWidth = RING_GLOW_WIDTH;
      ctx.beginPath();
      ctx.arc(flash.x, flash.y, flash.radius, 0, TWO_PI);
      ctx.stroke();

      ctx.globalAlpha = fade * RING_ALPHA_SCALE;
      ctx.lineWidth = RING_LINE_WIDTH;
      ctx.setLineDash([RING_DASH_A, RING_DASH_B]);
      ctx.beginPath();
      ctx.arc(flash.x, flash.y, flash.radius, 0, TWO_PI);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    const grad = ctx.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, flash.radius);
    grad.addColorStop(0, flash.color);
    grad.addColorStop(1, "transparent");
    ctx.globalAlpha = fade * FLASH_MAX_ALPHA;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(flash.x, flash.y, flash.radius, 0, TWO_PI);
    ctx.fill();
  }
}

function traceTrailPath(ctx: CanvasRenderingContext2D, spark: Spark): void {
  ctx.beginPath();
  const first = spark.trail[0];
  if (first) {
    ctx.moveTo(first.x, first.y);
  }
  for (let i = 1; i < spark.trail.length; i++) {
    const pt = spark.trail[i];
    if (pt) {
      ctx.lineTo(pt.x, pt.y);
    }
  }
  ctx.lineTo(spark.x, spark.y);
}

export function drawSparkTrails(ctx: CanvasRenderingContext2D, sparks: Spark[]): void {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const spark of sparks) {
    const progress = spark.life / spark.maxLife;
    const baseAlpha = Math.max(0, 1 - progress * progress);
    const shimmer =
      spark.visual.twinkle && progress > TWINKLE_START
        ? TWINKLE_BASE + TWINKLE_AMP * Math.sin(spark.life * TWINKLE_FREQ)
        : 1;
    const alpha = baseAlpha * shimmer;

    if (spark.trail.length > 0) {
      // Pass 1: wide soft neon halo; Pass 2: crisp inner filament
      traceTrailPath(ctx, spark);
      ctx.strokeStyle = spark.visual.color;
      ctx.globalAlpha = alpha * OUTER_GLOW_ALPHA;
      ctx.lineWidth = spark.visual.width * OUTER_GLOW_WIDTH_MULT;
      ctx.stroke();

      ctx.strokeStyle = progress < HOT_CORE_PHASE ? WARM_CORE : spark.visual.color;
      ctx.globalAlpha = alpha * INNER_CORE_ALPHA;
      ctx.lineWidth = spark.visual.width;
      ctx.stroke();
    }

    ctx.globalAlpha = alpha;
    ctx.fillStyle = WARM_CORE;
    ctx.beginPath();
    ctx.arc(spark.x, spark.y, spark.visual.width * TIP_RADIUS_SCALE, 0, TWO_PI);
    ctx.fill();
  }
}

export function drawStaticShell(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radius: number,
  color: string,
): void {
  const grad = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
  grad.addColorStop(0, color);
  grad.addColorStop(1, "transparent");
  ctx.globalAlpha = FLASH_MAX_ALPHA;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, TWO_PI);
  ctx.fill();

  ctx.globalAlpha = STATIC_RAY_ALPHA;
  ctx.strokeStyle = color;
  ctx.lineWidth = STATIC_RAY_WIDTH;
  for (let i = 0; i < STATIC_RAYS; i++) {
    const angle = (i / STATIC_RAYS) * TWO_PI;
    const inner = radius * STATIC_INNER_RATIO;
    ctx.beginPath();
    ctx.moveTo(centerX + Math.cos(angle) * inner, centerY + Math.sin(angle) * inner);
    ctx.lineTo(centerX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius);
    ctx.stroke();
  }
}
