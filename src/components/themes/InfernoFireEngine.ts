/**
 * Ultra-lightweight smooth volumetric Canvas 2D fire simulation:
 * - Pre-baked curved blackbody RGBA lookup table (zero per-pixel Math.pow)
 * - Fast continuous bilinear advection with row-hoisted wave sway (zero inner-loop Math.sin)
 * - Cached underlay gradient & bilinear upscaling (`low` quality for fast software rasterization)
 * - Pooled velocity-streaking sparks
 *
 * Designed to look crisp and organic while staying well inside Rule 11 --disable-gpu CPU budgets.
 */

const NOISE_SIZE = 64;
const NOISE_MASK = NOISE_SIZE - 1;
const MAX_SPARKS = 36;

interface Spark {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  phase: number;
}

interface RgbStop {
  t: number;
  r: number;
  g: number;
  b: number;
  a: number;
}

const DEFAULT_STOP: RgbStop = { t: 0, r: 0, g: 0, b: 0, a: 0 };

// Physically inspired blackbody radiation + crisp crimson-to-transparent soot edge.
const BLACKBODY_STOPS: readonly RgbStop[] = [
  DEFAULT_STOP,
  { t: 0.11, r: 58, g: 6, b: 2, a: 0 },
  { t: 0.24, r: 158, g: 16, b: 4, a: 148 },
  { t: 0.42, r: 232, g: 44, b: 8, a: 216 },
  { t: 0.6, r: 255, g: 102, b: 18, a: 244 },
  { t: 0.76, r: 255, g: 176, b: 42, a: 254 },
  { t: 0.89, r: 255, g: 228, b: 126, a: 255 },
  { t: 1.0, r: 255, g: 250, b: 228, a: 255 },
];

function buildPalette(): {
  r: Uint8Array;
  g: Uint8Array;
  b: Uint8Array;
  a: Uint8Array;
} {
  const r = new Uint8Array(256);
  const g = new Uint8Array(256);
  const b = new Uint8Array(256);
  const a = new Uint8Array(256);

  for (let i = 0; i < 256; i++) {
    // Bake S-curve directly into the LUT to eliminate Math.pow inside the per-frame loop.
    const raw = i / 255;
    const t = raw <= 0 ? 0 : Math.min(1, Math.pow(raw, 1.32) * 1.14);
    let lo = BLACKBODY_STOPS[0] ?? DEFAULT_STOP;
    let hi = BLACKBODY_STOPS[BLACKBODY_STOPS.length - 1] ?? DEFAULT_STOP;
    for (let s = 0; s < BLACKBODY_STOPS.length - 1; s++) {
      const curr = BLACKBODY_STOPS[s];
      const next = BLACKBODY_STOPS[s + 1];
      if (curr && next && t >= curr.t && t <= next.t) {
        lo = curr;
        hi = next;
        break;
      }
    }
    const span = hi.t - lo.t || 1;
    const u = (t - lo.t) / span;
    r[i] = Math.round(lo.r + (hi.r - lo.r) * u);
    g[i] = Math.round(lo.g + (hi.g - lo.g) * u);
    b[i] = Math.round(lo.b + (hi.b - lo.b) * u);
    a[i] = Math.round(lo.a + (hi.a - lo.a) * u);
  }
  return { r, g, b, a };
}

function createNoiseTable(): Float32Array {
  const table = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  let seed = 0x5f3759df;
  for (let i = 0; i < table.length; i++) {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    table[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return table;
}

const PALETTE = buildPalette();
const NOISE_TABLE = createNoiseTable();

function sampleNoiseFast(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const x0 = xi & NOISE_MASK;
  const x1 = (xi + 1) & NOISE_MASK;
  const y0 = (yi & NOISE_MASK) * NOISE_SIZE;
  const y1 = ((yi + 1) & NOISE_MASK) * NOISE_SIZE;

  const n00 = NOISE_TABLE[y0 + x0] ?? 0;
  const n10 = NOISE_TABLE[y0 + x1] ?? 0;
  const n01 = NOISE_TABLE[y1 + x0] ?? 0;
  const n11 = NOISE_TABLE[y1 + x1] ?? 0;

  const top = n00 + (n10 - n00) * xf;
  const bot = n01 + (n11 - n01) * xf;
  return top + (bot - top) * yf;
}

export type FireIntensity = "room" | "signin";

export class InfernoFireEngine {
  private offscreen: HTMLCanvasElement;
  private offCtx: CanvasRenderingContext2D | null;
  private cols = 0;
  private rows = 0;
  private heatA = new Float32Array(0);
  private heatB = new Float32Array(0);
  private imageData: ImageData | null = null;
  private glowGradient: CanvasGradient | null = null;
  private readonly sparks: Spark[] = Array.from({ length: MAX_SPARKS }, () => ({
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 1,
    size: 1.5,
    phase: 0,
  }));
  private elapsed = 12.4;
  private rngState = 0x1337beef;
  private displayW = 1;
  private displayH = 1;
  private readonly intensity: FireIntensity;

  constructor(intensity: FireIntensity = "room") {
    this.intensity = intensity;
    this.offscreen = document.createElement("canvas");
    this.offCtx = this.offscreen.getContext("2d");
  }

  /** Rebuilds the offscreen canvas and cached gradient after a Chrome GPU context loss. */
  resetContext(targetCtx?: CanvasRenderingContext2D): void {
    this.offscreen = document.createElement("canvas");
    this.offCtx = this.offscreen.getContext("2d");
    this.cols = 0;
    this.rows = 0;
    this.imageData = null;
    this.glowGradient = null;
    this.resize(this.displayW, this.displayH, targetCtx);
  }

  /** Renders a soft, intentional static hearth glow when prefers-reduced-motion is active. */
  renderStaticGlow(targetCtx: CanvasRenderingContext2D): void {
    const w = this.displayW;
    const h = this.displayH;
    targetCtx.clearRect(0, 0, w, h);
    if (this.glowGradient) {
      targetCtx.fillStyle = this.glowGradient;
      targetCtx.fillRect(0, 0, w, h);
    }
  }

  private rand(): number {
    this.rngState = (this.rngState + 0x6d2b79f5) | 0;
    let t = Math.imul(this.rngState ^ (this.rngState >>> 15), 1 | this.rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  resize(width: number, height: number, targetCtx?: CanvasRenderingContext2D): void {
    this.displayW = Math.max(1, Math.round(width));
    this.displayH = Math.max(1, Math.round(height));

    if (targetCtx) {
      const glow = targetCtx.createLinearGradient(0, this.displayH, 0, 0);
      if (this.intensity === "signin") {
        glow.addColorStop(0, "rgba(194, 42, 10, 0.52)");
        glow.addColorStop(0.45, "rgba(130, 22, 6, 0.22)");
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else {
        glow.addColorStop(0, "rgba(182, 38, 10, 0.42)");
        glow.addColorStop(0.5, "rgba(110, 18, 6, 0.14)");
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      }
      this.glowGradient = glow;
    }

    const targetCols = Math.max(84, Math.min(220, Math.round(this.displayW / 6.2)));
    const targetRows = this.intensity === "signin" ? 62 : 44;
    if (targetCols === this.cols && targetRows === this.rows) return;

    this.cols = targetCols;
    this.rows = targetRows;
    this.heatA = new Float32Array(this.cols * this.rows);
    this.heatB = new Float32Array(this.cols * this.rows);
    this.offscreen.width = this.cols;
    this.offscreen.height = this.rows;
    this.imageData = this.offCtx ? this.offCtx.createImageData(this.cols, this.rows) : null;

    for (let i = 0; i < 36; i++) {
      this.stepSimulation(0.04);
    }
    for (let i = 0; i < 16; i++) {
      this.spawnSpark(true);
    }
  }

  private seedHearthRow(t: number): void {
    const cols = this.cols;
    const rows = this.rows;
    const bottomRow = (rows - 1) * cols;
    const secondRow = (rows - 2) * cols;
    const invCols = 1 / (cols - 1 || 1);

    for (let x = 0; x < cols; x++) {
      const u = x * invCols;
      const edgeDist = Math.abs(u - 0.5) * 2;
      const edgeLift = edgeDist * edgeDist * 0.34;
      const baseEnvelope = this.intensity === "signin" ? 0.72 + edgeLift : 0.56 + edgeLift;

      const wave1 = Math.sin(u * 23.0 + t * 3.1) * 0.19;
      const wave2 = Math.sin(u * 47.0 - t * 4.8) * 0.15;
      const wave3 = Math.sin(u * 13.0 + t * 1.65) * 0.11;
      const flicker = sampleNoiseFast(x * 0.34 + t * 2.8, t * 6.4) * 0.36;
      const hs = sampleNoiseFast(x * 0.19 - t * 1.35, t * 3.9);
      const hotspot = hs * hs * hs * 0.58;

      const fuel = Math.max(
        0.45,
        Math.min(1.12, baseEnvelope + wave1 + wave2 + wave3 + flicker + hotspot - 0.22),
      );
      this.heatB[bottomRow + x] = Math.max(0.62, fuel);
      const prevSecond = this.heatB[secondRow + x] ?? 0;
      this.heatB[secondRow + x] = Math.max(prevSecond, fuel * 0.92);
    }
  }

  private sampleAdvectedHeat(src: Float32Array, cols: number, sx: number, sy: number): number {
    const x0 = sx | 0;
    const y0 = sy | 0;
    const fx = sx - x0;
    const fy = sy - y0;
    const r0 = y0 * cols;
    const r1 = r0 + cols;

    const h00 = src[r0 + x0] ?? 0;
    const h10 = src[r0 + x0 + 1] ?? 0;
    const h01 = src[r1 + x0] ?? 0;
    const h11 = src[r1 + x0 + 1] ?? 0;

    const top = h00 + (h10 - h00) * fx;
    const bot = h01 + (h11 - h01) * fx;
    return top + (bot - top) * fy;
  }

  private computeCellCooling(
    x: number,
    invCols: number,
    h: number,
    tallFactor: number,
    n2: number,
    isRoom: boolean,
    riseScale: number,
  ): number {
    let centerCalm = 0;
    if (isRoom) {
      const d = Math.abs(x * invCols - 0.5) * 2.5;
      if (d < 1) centerCalm = (1 - d) * 0.011;
    }
    const erode = n2 < 0.62 ? (0.62 - n2) * 0.062 * tallFactor : 0;
    return (0.009 + h * 0.02 + centerCalm + erode) * riseScale;
  }

  private stepSimulation(dt: number): void {
    this.elapsed += dt;
    const t = this.elapsed;
    const cols = this.cols;
    const rows = this.rows;
    if (cols < 2 || rows < 3) return;

    const src = this.heatA;
    const dst = this.heatB;
    const riseScale = dt * 33.0;
    const maxSx = cols - 1.001;
    const maxSy = rows - 1.001;
    const invRows = 1 / (rows - 1);
    const invCols = 1 / (cols - 1 || 1);
    const isRoom = this.intensity !== "signin";

    for (let y = 0; y < rows - 1; y++) {
      const h = 1 - y * invRows;
      const rowOff = y * cols;
      const tallFactor = 0.65 + h * 1.35;
      const swayBase = Math.sin(t * 2.6 + y * 0.28) * (0.3 + h * 0.48);
      const swayAmp = 1.08 + h * 1.9;
      const ny1 = y * 0.16 + t * 3.4;
      const ny2 = y * 0.29 + t * 5.2;

      for (let x = 0; x < cols; x++) {
        const n1 = sampleNoiseFast(x * 0.15 + t * 0.68, ny1);
        const n2 = sampleNoiseFast(x * 0.31 - t * 0.92, ny2);
        const vy = (1.06 + n2 * 0.7) * riseScale;
        const sway = (n1 - 0.5) * swayAmp + swayBase;
        const sx = Math.max(0, Math.min(maxSx, x - sway * riseScale * 0.75));
        const sy = Math.min(maxSy, y + vy);
        const advected = this.sampleAdvectedHeat(src, cols, sx, sy);
        const cool = this.computeCellCooling(x, invCols, h, tallFactor, n2, isRoom, riseScale);
        dst[rowOff + x] = Math.max(0, Math.min(1, advected - cool));
      }
    }

    this.seedHearthRow(t);
    this.heatA = dst;
    this.heatB = src;
  }

  private spawnSpark(randomY = false): void {
    const spark = this.sparks.find((s) => s.life <= 0);
    if (!spark) return;

    const x = this.rand() * this.displayW;
    const y = randomY
      ? this.displayH * (0.18 + this.rand() * 0.78)
      : this.displayH - 4 - this.rand() * 22;

    spark.x = x;
    spark.y = y;
    spark.prevX = x;
    spark.prevY = y + 3;
    spark.vx = (this.rand() - 0.5) * 28;
    spark.vy = 26 + this.rand() * 58;
    spark.maxLife = 1.0 + this.rand() * 1.9;
    spark.life = randomY ? Math.max(0.05, this.rand() * spark.maxLife) : spark.maxLife;
    spark.size = 1.0 + this.rand() * 1.7;
    spark.phase = this.rand() * Math.PI * 2;
  }

  private updateAndDrawSparks(ctx: CanvasRenderingContext2D, dt: number): void {
    if (this.rand() < (this.intensity === "signin" ? 0.52 : 0.36)) {
      this.spawnSpark(false);
    }

    const t = this.elapsed;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";

    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (!s || s.life <= 0) continue;

      s.prevX = s.x;
      s.prevY = s.y;
      s.x += (s.vx + Math.sin(t * 2.4 + s.y * 0.045 + s.phase) * 26) * dt;
      s.y -= s.vy * dt;
      s.life -= dt;

      if (s.life <= 0 || s.y < -12 || s.x < -16 || s.x > this.displayW + 16) {
        s.life = 0;
        continue;
      }

      const lifeRatio = s.life / s.maxLife;
      const flicker = 0.65 + 0.35 * Math.sin(t * 16 + s.phase);
      const alpha = Math.min(1, lifeRatio * 1.45) * flicker;
      const g = Math.round(92 + lifeRatio * 150);
      const b = Math.round(18 + lifeRatio * lifeRatio * 165);

      ctx.strokeStyle = `rgba(255,${g},${b},${(alpha * 0.85).toFixed(2)})`;
      ctx.lineWidth = s.size * (0.55 + lifeRatio * 0.55);
      ctx.beginPath();
      ctx.moveTo(s.prevX, s.prevY);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }

    ctx.restore();
  }

  renderFrame(targetCtx: CanvasRenderingContext2D, dt: number): void {
    const safeDt = Math.max(0.008, Math.min(0.055, dt));
    if (!this.offCtx || !this.imageData) return;

    this.stepSimulation(safeDt);

    const pixels = this.imageData.data;
    const heat = this.heatA;
    const total = this.cols * this.rows;
    for (let i = 0; i < total; i++) {
      const idx = ((heat[i] ?? 0) * 255) | 0;
      const p = i << 2;
      pixels[p] = PALETTE.r[idx] ?? 0;
      pixels[p + 1] = PALETTE.g[idx] ?? 0;
      pixels[p + 2] = PALETTE.b[idx] ?? 0;
      pixels[p + 3] = PALETTE.a[idx] ?? 0;
    }
    this.offCtx.putImageData(this.imageData, 0, 0);

    this.renderStaticGlow(targetCtx);

    // Fast bilinear upscale; crop the raw seeded bottom row so only smoothly advected flames meet the edge.
    targetCtx.imageSmoothingEnabled = true;
    targetCtx.imageSmoothingQuality = "low";
    targetCtx.drawImage(
      this.offscreen,
      0,
      0,
      this.cols,
      Math.max(1, this.rows - 2),
      0,
      0,
      this.displayW,
      this.displayH,
    );

    this.updateAndDrawSparks(targetCtx, safeDt);
  }
}
