"use client";

import { useEffect, useRef } from "react";
import type { CollisionEvent, Scene } from "@/lib/types";
import { ARENA_H, ARENA_W } from "@/lib/sim";

export interface RevealInfo {
  startAt: number;
  totalT: number;
  events: CollisionEvent[];
}

type Phase = "intro" | "judging" | "reveal" | "verdict" | "gameover";

const PAIR_COLORS: Record<string, string> = {
  A: "#22d3ee",
  B: "#fbbf24",
  C: "#c084fc",
};

const THEMES = [
  { accent: "#22d3ee", bgTop: "#0a1220", bgBot: "#05070d", grid: "rgba(56,189,248,0.07)" },
  { accent: "#60a5fa", bgTop: "#0a1024", bgBot: "#05070d", grid: "rgba(96,165,250,0.07)" },
  { accent: "#a78bfa", bgTop: "#0e0a22", bgBot: "#05070d", grid: "rgba(167,139,250,0.07)" },
  { accent: "#e879f9", bgTop: "#160a1e", bgBot: "#05070d", grid: "rgba(232,121,249,0.07)" },
  { accent: "#fb7185", bgTop: "#1c0a10", bgBot: "#05070d", grid: "rgba(251,113,133,0.07)" },
];

function themeFor(level: number) {
  return THEMES[Math.min(Math.floor((level - 1) / 2), THEMES.length - 1)];
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface Dust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

interface Fx {
  particles: Particle[];
  dust: Dust[];
  arenaFlash: number;
  lastNow: number;
}

function createFx(now: number): Fx {
  const dust: Dust[] = [];
  for (let i = 0; i < 26; i++) {
    dust.push({
      x: Math.random() * ARENA_W,
      y: Math.random() * ARENA_H,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.5) * 10,
      size: 0.6 + Math.random() * 1.4,
      alpha: 0.06 + Math.random() * 0.14,
    });
  }
  return { particles: [], dust, arenaFlash: 0, lastNow: now };
}

interface ArenaProps {
  scene: Scene | null;
  phase: Phase;
  reveal: RevealInfo | null;
  flashAt: number | null;
  danger: boolean;
  streak: number;
  onRevealDone?: () => void;
  onFlash?: () => void;
}

type BallView = Scene["balls"][number];

export function Arena(props: ArenaProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef(props);
  const fxRef = useRef<Fx | null>(null);
  const doneRef = useRef(false);
  const lastStartRef = useRef<number | null>(null);
  const flashedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    propsRef.current = props;
  });

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const canvas = canvasRef.current;
      const now = performance.now();
      if (!fxRef.current) fxRef.current = createFx(now);
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          drawFrame(
            ctx,
            canvas,
            propsRef.current,
            fxRef.current,
            now,
            doneRef,
            lastStartRef,
            flashedRef
          );
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="block h-auto w-full rounded-xl"
      style={{ aspectRatio: `${ARENA_W} / ${ARENA_H}` }}
      aria-label="Arena showing moving balls. Judge whether they collide."
    />
  );
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  props: ArenaProps,
  fx: Fx,
  now: number,
  doneRef: { current: boolean },
  lastStartRef: { current: number | null },
  flashedRef: { current: Set<string> }
) {
  const dt = Math.min(0.05, Math.max(0, (now - fx.lastNow) / 1000));
  fx.lastNow = now;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (
    canvas.width !== Math.floor(ARENA_W * dpr) ||
    canvas.height !== Math.floor(ARENA_H * dpr)
  ) {
    canvas.width = Math.floor(ARENA_W * dpr);
    canvas.height = Math.floor(ARENA_H * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, ARENA_W, ARENA_H);

  const { scene, phase, reveal } = props;
  const theme = themeFor(scene?.level ?? 1);
  drawBackground(ctx, theme);

  for (const d of fx.dust) {
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.x < -10) d.x = ARENA_W + 10;
    if (d.x > ARENA_W + 10) d.x = -10;
    if (d.y < -10) d.y = ARENA_H + 10;
    if (d.y > ARENA_H + 10) d.y = -10;
    ctx.fillStyle = `rgba(200,220,255,${d.alpha})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!scene) return;

  let t = 0;
  if (phase === "reveal" && reveal) {
    const elapsed = (now - reveal.startAt) / 1000;
    t = Math.min(elapsed, reveal.totalT);
    if (elapsed >= reveal.totalT && !doneRef.current) {
      doneRef.current = true;
      props.onRevealDone?.();
    }
  } else if (phase === "verdict" || phase === "gameover") {
    t = reveal ? reveal.totalT : 0;
  }
  if (reveal && reveal.startAt !== lastStartRef.current) {
    lastStartRef.current = reveal.startAt;
    doneRef.current = false;
    flashedRef.current.clear();
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(2, 2, ARENA_W - 4, ARENA_H - 4);
  ctx.clip();

  if (scene.kind === "choice") {
    for (const pair of scene.pairs) {
      const a = scene.balls.find((b) => b.id === pair.a);
      const b = scene.balls.find((b) => b.id === pair.b);
      if (a && b) drawPairRing(ctx, a, b, pair.id, t, phase === "judging", now);
    }
  }

  for (const ball of scene.balls) {
    drawBall(ctx, ball, t, phase === "judging" || phase === "intro");
  }

  if (phase === "reveal" && reveal) {
    for (const ev of reveal.events) {
      if (ev.t <= t && t - ev.t < 0.3) {
        const key = `${ev.a}+${ev.b}`;
        if (!flashedRef.current.has(key)) {
          flashedRef.current.add(key);
          props.onFlash?.();
          const a = scene.balls.find((b) => b.id === ev.a);
          if (a) {
            const x = a.x + a.vx * ev.t;
            const y = a.y + a.vy * ev.t;
            burst(ctx, x, y, a.color, fx);
          }
        }
        const a = scene.balls.find((b) => b.id === ev.a);
        if (a) {
          const x = a.x + a.vx * ev.t;
          const y = a.y + a.vy * ev.t;
          const prog = (t - ev.t) / 0.3;
          ctx.strokeStyle = `rgba(255,255,255,${1 - prog})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(x, y, 16 + prog * 220, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = hexA(a.color, (1 - prog) * 0.8);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, 8 + prog * 120, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = `rgba(255,255,255,${0.9 - prog * 0.7})`;
          ctx.beginPath();
          ctx.arc(x, y, a.r * (1 + prog * 0.6), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  ctx.restore();

  // Particles
  for (let i = fx.particles.length - 1; i >= 0; i--) {
    const p = fx.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 60 * dt;
    p.life -= dt;
    if (p.life <= 0) {
      fx.particles.splice(i, 1);
      continue;
    }
    ctx.fillStyle = hexA(p.color, Math.max(0, p.life / p.maxLife));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Danger vignette
  if (props.danger) {
    const vg = ctx.createRadialGradient(
      ARENA_W / 2,
      ARENA_H / 2,
      ARENA_H * 0.3,
      ARENA_W / 2,
      ARENA_H / 2,
      ARENA_W * 0.7
    );
    vg.addColorStop(0, "rgba(244,63,94,0)");
    vg.addColorStop(1, "rgba(244,63,94,0.3)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  }

  // Streak glow
  if (props.streak >= 5) {
    const s = Math.min(props.streak, 20) / 20;
    const sg = ctx.createLinearGradient(0, ARENA_H, 0, ARENA_H - 90);
    sg.addColorStop(0, `rgba(251,191,36,${0.16 * s})`);
    sg.addColorStop(1, "rgba(251,191,36,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, ARENA_H - 90, ARENA_W, 90);
  }

  // Decaying arena flash from collisions
  fx.arenaFlash = Math.max(0, fx.arenaFlash - dt * 2.4);
  const flashAlpha = Math.max(
    fx.arenaFlash,
    props.flashAt !== null && phase === "judging"
      ? Math.max(0, 1 - (now - props.flashAt) / 150) * 0.85
      : 0
  );
  if (flashAlpha > 0) {
    ctx.fillStyle = `rgba(255,255,255,${flashAlpha})`;
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  }

  ctx.strokeStyle = hexA(theme.accent, 0.4);
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, ARENA_W - 2, ARENA_H - 2);
}

function burst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  fx: Fx
) {
  fx.arenaFlash = 0.3;
  const count = 24;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 220;
    fx.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      life: 0.45 + Math.random() * 0.45,
      maxLife: 0.9,
      size: 1.5 + Math.random() * 3,
      color: i % 3 === 0 ? "#ffffff" : color,
    });
  }
  if (fx.particles.length > 200) {
    fx.particles.splice(0, fx.particles.length - 200);
  }
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  theme: (typeof THEMES)[number]
) {
  const grad = ctx.createLinearGradient(0, 0, 0, ARENA_H);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(1, theme.bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);

  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  for (let x = 40; x < ARENA_W; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ARENA_H);
    ctx.stroke();
  }
  for (let y = 40; y < ARENA_H; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA_W, y);
    ctx.stroke();
  }

  const glow = ctx.createRadialGradient(
    ARENA_W / 2,
    ARENA_H / 2,
    ARENA_H * 0.2,
    ARENA_W / 2,
    ARENA_H / 2,
    ARENA_W * 0.75
  );
  glow.addColorStop(0, hexA(theme.accent, 0.07));
  glow.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);
}

function drawBall(
  ctx: CanvasRenderingContext2D,
  ball: BallView,
  t: number,
  showGuides: boolean
) {
  const x = ball.x + ball.vx * t;
  const y = ball.y + ball.vy * t;
  const bx = ball.x + ball.vx * (t - 0.5);
  const by = ball.y + ball.vy * (t - 0.5);
  const ax = ball.x + ball.vx * (t + 0.55);
  const ay = ball.y + ball.vy * (t + 0.55);

  // Comet trail
  const trail = ctx.createLinearGradient(bx, by, x, y);
  trail.addColorStop(0, hexA(ball.color, 0));
  trail.addColorStop(1, hexA(ball.color, 0.5));
  ctx.strokeStyle = trail;
  ctx.lineWidth = Math.max(3, ball.r * 0.8);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(x, y);
  ctx.stroke();

  if (showGuides && t === 0) {
    ctx.setLineDash([5, 7]);
    ctx.strokeStyle = hexA(ball.color, 0.16);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Outer glow
  ctx.save();
  ctx.shadowColor = ball.color;
  ctx.shadowBlur = 22;
  ctx.strokeStyle = hexA(ball.color, 0.4);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, ball.r + 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Metallic body
  const g = ctx.createRadialGradient(
    x - ball.r * 0.4,
    y - ball.r * 0.45,
    ball.r * 0.12,
    x,
    y,
    ball.r
  );
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.22, ball.color);
  g.addColorStop(0.78, ball.color);
  g.addColorStop(1, shade(ball.color, -0.45));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, ball.r, 0, Math.PI * 2);
  ctx.fill();

  // Dark rim
  ctx.strokeStyle = "rgba(0,0,0,0.4)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, y, ball.r - 0.7, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPairRing(
  ctx: CanvasRenderingContext2D,
  a: BallView,
  b: BallView,
  id: string,
  t: number,
  strong: boolean,
  now: number
) {
  const color = PAIR_COLORS[id] ?? "#ffffff";
  const alpha = strong ? 0.95 : 0.4;
  ctx.strokeStyle = hexA(color, alpha);
  ctx.lineWidth = strong ? 2.5 : 1.5;
  ctx.setLineDash([7, 6]);
  ctx.lineDashOffset = -now / 45;
  for (const ball of [a, b]) {
    const x = ball.x + ball.vx * t;
    const y = ball.y + ball.vy * t;
    ctx.beginPath();
    ctx.arc(x, y, ball.r + 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  const lx = a.x + a.vx * t - a.r - 18;
  const ly = a.y + a.vy * t - 10;
  ctx.fillStyle = hexA(color, strong ? 1 : 0.75);
  ctx.beginPath();
  ctx.arc(lx + 5, ly + 5, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#05060b";
  ctx.font = "700 12px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(id, lx + 5, ly + 5.5);
}

function hexA(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * (1 + f));
  const g = Math.round(((n >> 8) & 255) * (1 + f));
  const b = Math.round((n & 255) * (1 + f));
  return `rgb(${r},${g},${b})`;
}
