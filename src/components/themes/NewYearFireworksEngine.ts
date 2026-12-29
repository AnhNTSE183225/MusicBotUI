import {
  advanceFlashList,
  advanceSparkList,
  CYAN,
  drawFlashList,
  drawSparkTrails,
  drawStaticShell,
  GOLD,
  GRAVITY_PX_PER_SEC2,
  HALF,
  MAGENTA,
  pickShellColor,
  pickShellKind,
  SHELL_SPECS,
  TWO_PI,
  WARM_CORE,
  type BurstFlash,
  type FireworksIntensity,
  type Point,
  type ShellKind,
  type Spark,
} from "@/components/themes/newYearFireworksSpecs";

export type { FireworksIntensity };

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  shellKind: ShellKind;
  trail: Point[];
}

const DEFAULT_WIDTH_PX = 1280;
const DEFAULT_HEIGHT_PX = 800;
const MIN_DT_SECONDS = 0.008;
const MAX_DT_SECONDS = 0.075;

const MAX_AMBIENT_SPARKS = 300;
const MAX_CURSOR_SPARKS = 140;
const MAX_ROCKETS = 5;
const MAX_FLASHES = 10;

const ROCKET_GRAVITY_FACTOR = 0.24;
const ROCKET_STOP_VY = -38;
const ROCKET_SPEED_MIN = 470;
const ROCKET_SPEED_RANGE = 210;
const ROCKET_DRIFT_RANGE = 56;
const ROCKET_TRAIL_LENGTH = 11;
const ROCKET_SPAWN_OFFSET_Y = 12;
const ROCKET_HEAD_RADIUS = 3.2;
const ROCKET_GLOW_WIDTH = 6;
const ROCKET_GLOW_ALPHA = 0.28;
const ROCKET_TRAIL_WIDTH = 2.4;
const ROCKET_TRAIL_ALPHA = 0.9;

const LAUNCH_INTERVAL_ROOM = 1.2;
const LAUNCH_INTERVAL_SIGNIN = 0.9;
const LAUNCH_JITTER_BASE = 0.65;
const LAUNCH_JITTER_SPAN = 0.65;
const INITIAL_LAUNCH_DELAY = 0.18;

const CURSOR_SPARK_COUNT = 5;
const CURSOR_SPEED_MIN = 45;
const CURSOR_SPEED_RANGE = 95;
const CURSOR_LIFT = 26;
const CURSOR_LIFE_MIN = 0.45;
const CURSOR_LIFE_RANGE = 0.3;
const CURSOR_DRAG = 0.95;
const CURSOR_TRAIL = 6;
const CURSOR_GRAVITY = 0.72;
const CURSOR_WIDTH = 1.7;

const CLICK_BURST_COUNT = 28;
const CLICK_SPEED_MIN = 88;
const CLICK_SPEED_RANGE = 175;
const CLICK_LIFE_MIN = 0.78;
const CLICK_LIFE_RANGE = 0.44;
const CLICK_DRAG = 0.96;
const CLICK_TRAIL = 8;
const CLICK_GRAVITY = 0.88;
const CLICK_WIDTH = 2.0;

const FLASH_START_RADIUS = 18;
const FLASH_RADIUS_BASE = 160;
const FLASH_LIFE_SECS = 0.58;
const RING_MAX_RADIUS = 205;
const RING_FLASH_LIFE_SECS = 0.92;
const ANGLE_JITTER = 0.11;
const ACCENT_MOD = 4;

const OPENING_LEFT_X = 0.09;
const OPENING_LEFT_Y = 0.34;
const OPENING_TOP_X = 0.49;
const OPENING_TOP_Y = 0.12;
const OPENING_RIGHT_X = 0.92;
const OPENING_RIGHT_Y = 0.22;
const OPENING_WILLOW_X = 0.84;
const OPENING_WILLOW_Y = 0.74;
const OPENING_STEP_DT = 0.16;
const OPENING_WARMUP_STEPS = 3;

const MARGIN_LEFT_MIN = 0.05;
const MARGIN_LEFT_MAX = 0.22;
const MARGIN_RIGHT_MIN = 0.78;
const MARGIN_RIGHT_SPAN = 0.17;
const MARGIN_TOP_MIN = 0.36;
const MARGIN_TOP_SPAN = 0.28;
const ZONE_MOD = 3;
const TARGET_Y_SIDE_MIN = 0.14;
const TARGET_Y_SIDE_SPAN = 0.42;
const TARGET_Y_TOP_MIN = 0.08;
const TARGET_Y_TOP_SPAN = 0.14;

const STATIC_STAR_COUNT = 34;
const STAR_X_MULT = 73;
const STAR_X_OFFSET = 29;
const STAR_Y_MULT = 41;
const STAR_Y_OFFSET = 13;
const STAR_PERCENT = 0.01;
const STAR_ALPHA = 0.45;
const STAR_RADIUS = 1.2;
const STATIC_LEFT_RADIUS = 210;
const STATIC_RIGHT_RADIUS = 220;
const STATIC_TOP_RADIUS = 180;

export class NewYearFireworksEngine {
  private width = DEFAULT_WIDTH_PX;
  private height = DEFAULT_HEIGHT_PX;
  private rockets: Rocket[] = [];
  private ambientSparks: Spark[] = [];
  private cursorSparks: Spark[] = [];
  private flashes: BurstFlash[] = [];
  private launchCooldown = INITIAL_LAUNCH_DELAY;
  private sequenceIndex = 0;
  private seededOpening = false;
  private readonly intensity: FireworksIntensity;

  constructor(intensity: FireworksIntensity) {
    this.intensity = intensity;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    if (!this.seededOpening && this.width > 1 && this.height > 1) {
      this.seededOpening = true;
      this.seedOpeningDisplay();
    }
  }

  hasCursorParticles(): boolean {
    return this.cursorSparks.length > 0;
  }

  spawnCursorSpark(x: number, y: number): void {
    const color = pickShellColor(this.sequenceIndex++);
    for (let i = 0; i < CURSOR_SPARK_COUNT; i++) {
      const angle = Math.random() * TWO_PI;
      const speed = CURSOR_SPEED_MIN + Math.random() * CURSOR_SPEED_RANGE;
      this.pushSpark(
        this.cursorSparks,
        {
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - CURSOR_LIFT,
          life: 0,
          maxLife: CURSOR_LIFE_MIN + Math.random() * CURSOR_LIFE_RANGE,
          gravityScale: CURSOR_GRAVITY,
          drag: CURSOR_DRAG,
          visual: {
            color: i === 0 ? WARM_CORE : color,
            width: CURSOR_WIDTH,
            twinkle: true,
            maxTrail: CURSOR_TRAIL,
          },
          trail: [{ x, y }],
        },
        MAX_CURSOR_SPARKS,
      );
    }
  }

  spawnClickBurst(x: number, y: number): void {
    const primary = pickShellColor(this.sequenceIndex++);
    const accent = pickShellColor(this.sequenceIndex + 1);
    for (let i = 0; i < CLICK_BURST_COUNT; i++) {
      const angle = (i / CLICK_BURST_COUNT) * TWO_PI + (Math.random() - HALF) * ANGLE_JITTER;
      const speed = CLICK_SPEED_MIN + Math.random() * CLICK_SPEED_RANGE;
      this.pushSpark(
        this.cursorSparks,
        {
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: CLICK_LIFE_MIN + Math.random() * CLICK_LIFE_RANGE,
          gravityScale: CLICK_GRAVITY,
          drag: CLICK_DRAG,
          visual: {
            color: i % ACCENT_MOD === 0 ? accent : primary,
            width: CLICK_WIDTH,
            twinkle: i % 2 === 0,
            maxTrail: CLICK_TRAIL,
          },
          trail: [{ x, y }],
        },
        MAX_CURSOR_SPARKS,
      );
    }
  }

  renderStaticSky(ctx: CanvasRenderingContext2D): void {
    ctx.clearRect(0, 0, this.width, this.height);
    for (let i = 0; i < STATIC_STAR_COUNT; i++) {
      const x = ((i * STAR_X_MULT + STAR_X_OFFSET) % 100) * STAR_PERCENT * this.width;
      const y = ((i * STAR_Y_MULT + STAR_Y_OFFSET) % 100) * STAR_PERCENT * this.height;
      ctx.globalAlpha = STAR_ALPHA;
      ctx.fillStyle = pickShellColor(i);
      ctx.beginPath();
      ctx.arc(x, y, STAR_RADIUS, 0, TWO_PI);
      ctx.fill();
    }
    drawStaticShell(
      ctx,
      this.width * OPENING_LEFT_X,
      this.height * OPENING_LEFT_Y,
      STATIC_LEFT_RADIUS,
      GOLD,
    );
    drawStaticShell(
      ctx,
      this.width * OPENING_RIGHT_X,
      this.height * OPENING_RIGHT_Y,
      STATIC_RIGHT_RADIUS,
      CYAN,
    );
    drawStaticShell(
      ctx,
      this.width * OPENING_TOP_X,
      this.height * OPENING_TOP_Y,
      STATIC_TOP_RADIUS,
      MAGENTA,
    );
    ctx.globalAlpha = 1;
  }

  renderAmbientFrame(ctx: CanvasRenderingContext2D, rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, MIN_DT_SECONDS), MAX_DT_SECONDS);
    this.updateLaunchTimer(dt);
    this.updateRockets(dt);
    this.ambientSparks = advanceSparkList(this.ambientSparks, dt);
    this.flashes = advanceFlashList(this.flashes, dt);
    this.drawAmbientScene(ctx);
  }

  renderCursorFrame(ctx: CanvasRenderingContext2D, rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, MIN_DT_SECONDS), MAX_DT_SECONDS);
    this.cursorSparks = advanceSparkList(this.cursorSparks, dt);
    ctx.clearRect(0, 0, this.width, this.height);
    if (this.cursorSparks.length === 0) {
      return;
    }
    drawSparkTrails(ctx, this.cursorSparks);
    ctx.globalAlpha = 1;
  }

  private seedOpeningDisplay(): void {
    this.burstShell(
      this.width * OPENING_LEFT_X,
      this.height * OPENING_LEFT_Y,
      GOLD,
      "chrysanthemum",
    );
    this.burstShell(this.width * OPENING_RIGHT_X, this.height * OPENING_RIGHT_Y, CYAN, "ring");
    this.burstShell(this.width * OPENING_TOP_X, this.height * OPENING_TOP_Y, MAGENTA, "crackle");
    this.burstShell(this.width * OPENING_WILLOW_X, this.height * OPENING_WILLOW_Y, GOLD, "willow");
    // Advance small steps so opening shells already show lush ray trails on frame 1
    for (let step = 0; step < OPENING_WARMUP_STEPS; step++) {
      this.ambientSparks = advanceSparkList(this.ambientSparks, OPENING_STEP_DT * HALF);
      this.flashes = advanceFlashList(this.flashes, OPENING_STEP_DT * HALF);
    }
  }

  private updateLaunchTimer(dt: number): void {
    this.launchCooldown -= dt;
    if (this.launchCooldown > 0) {
      return;
    }
    const base = this.intensity === "signin" ? LAUNCH_INTERVAL_SIGNIN : LAUNCH_INTERVAL_ROOM;
    this.launchCooldown = base * (LAUNCH_JITTER_BASE + Math.random() * LAUNCH_JITTER_SPAN);
    if (this.rockets.length < MAX_ROCKETS) {
      this.launchRocket();
    }
  }

  private launchRocket(): void {
    const zone = this.sequenceIndex % ZONE_MOD;
    let xRatio = MARGIN_LEFT_MIN + Math.random() * (MARGIN_LEFT_MAX - MARGIN_LEFT_MIN);
    let targetYRatio = TARGET_Y_SIDE_MIN + Math.random() * TARGET_Y_SIDE_SPAN;
    if (zone === 1) {
      xRatio = MARGIN_RIGHT_MIN + Math.random() * MARGIN_RIGHT_SPAN;
    } else if (zone === 2) {
      xRatio = MARGIN_TOP_MIN + Math.random() * MARGIN_TOP_SPAN;
      targetYRatio = TARGET_Y_TOP_MIN + Math.random() * TARGET_Y_TOP_SPAN;
    }
    const shellKind = pickShellKind(this.sequenceIndex);
    const color = shellKind === "willow" ? GOLD : pickShellColor(this.sequenceIndex);
    this.sequenceIndex++;

    this.rockets.push({
      x: this.width * xRatio,
      y: this.height + ROCKET_SPAWN_OFFSET_Y,
      vx: (Math.random() - HALF) * ROCKET_DRIFT_RANGE,
      vy: -(ROCKET_SPEED_MIN + Math.random() * ROCKET_SPEED_RANGE),
      targetY: this.height * targetYRatio,
      color,
      shellKind,
      trail: [],
    });
  }

  private burstShell(originX: number, originY: number, color: string, kind: ShellKind): void {
    this.pushFlash({
      x: originX,
      y: originY,
      radius: FLASH_START_RADIUS,
      maxRadius: FLASH_RADIUS_BASE,
      color,
      life: 0,
      maxLife: FLASH_LIFE_SECS,
      isRing: false,
    });
    if (kind === "ring") {
      this.pushFlash({
        x: originX,
        y: originY,
        radius: 10,
        maxRadius: RING_MAX_RADIUS,
        color: CYAN,
        life: 0,
        maxLife: RING_FLASH_LIFE_SECS,
        isRing: true,
      });
    }
    this.emitShellSparks(originX, originY, color, kind);
  }

  private emitShellSparks(originX: number, originY: number, color: string, kind: ShellKind): void {
    const spec = SHELL_SPECS[kind];
    const accent = pickShellColor(this.sequenceIndex + 1);
    for (let i = 0; i < spec.count; i++) {
      const angle = (i / spec.count) * TWO_PI + (Math.random() - HALF) * ANGLE_JITTER;
      const speed = spec.speedMin + Math.random() * spec.speedRange;
      this.pushSpark(
        this.ambientSparks,
        {
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: spec.lifeMin + Math.random() * spec.lifeRange,
          gravityScale: spec.gravityScale,
          drag: spec.drag,
          visual: {
            color: kind === "willow" || i % ACCENT_MOD !== 0 ? color : accent,
            width: spec.width,
            twinkle: spec.twinkle,
            maxTrail: spec.trail,
          },
          trail: [{ x: originX, y: originY }],
        },
        MAX_AMBIENT_SPARKS,
      );
    }
  }

  private pushSpark(list: Spark[], spark: Spark, limit: number): void {
    if (list.length >= limit) {
      list.shift();
    }
    list.push(spark);
  }

  private pushFlash(flash: BurstFlash): void {
    if (this.flashes.length >= MAX_FLASHES) {
      this.flashes.shift();
    }
    this.flashes.push(flash);
  }

  private updateRockets(dt: number): void {
    const remaining: Rocket[] = [];
    for (const rocket of this.rockets) {
      rocket.trail.push({ x: rocket.x, y: rocket.y });
      if (rocket.trail.length > ROCKET_TRAIL_LENGTH) {
        rocket.trail.shift();
      }
      rocket.x += rocket.vx * dt;
      rocket.y += rocket.vy * dt;
      rocket.vy += GRAVITY_PX_PER_SEC2 * ROCKET_GRAVITY_FACTOR * dt;

      if (rocket.y <= rocket.targetY || rocket.vy >= ROCKET_STOP_VY) {
        this.burstShell(rocket.x, rocket.y, rocket.color, rocket.shellKind);
      } else {
        remaining.push(rocket);
      }
    }
    this.rockets = remaining;
  }

  private drawAmbientScene(ctx: CanvasRenderingContext2D): void {
    ctx.clearRect(0, 0, this.width, this.height);
    drawFlashList(ctx, this.flashes);
    for (const rocket of this.rockets) {
      this.drawRocket(ctx, rocket);
    }
    drawSparkTrails(ctx, this.ambientSparks);
    ctx.globalAlpha = 1;
  }

  private drawRocket(ctx: CanvasRenderingContext2D, rocket: Rocket): void {
    if (rocket.trail.length > 1) {
      ctx.lineCap = "round";
      ctx.beginPath();
      const first = rocket.trail[0];
      if (first) {
        ctx.moveTo(first.x, first.y);
      }
      for (let i = 1; i < rocket.trail.length; i++) {
        const pt = rocket.trail[i];
        if (pt) {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.lineTo(rocket.x, rocket.y);

      ctx.strokeStyle = rocket.color;
      ctx.lineWidth = ROCKET_GLOW_WIDTH;
      ctx.globalAlpha = ROCKET_GLOW_ALPHA;
      ctx.stroke();

      ctx.lineWidth = ROCKET_TRAIL_WIDTH;
      ctx.globalAlpha = ROCKET_TRAIL_ALPHA;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = WARM_CORE;
    ctx.beginPath();
    ctx.arc(rocket.x, rocket.y, ROCKET_HEAD_RADIUS, 0, TWO_PI);
    ctx.fill();
  }
}
