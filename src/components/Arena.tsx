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

interface ArenaProps {
  scene: Scene | null;
  phase: Phase;
  reveal: RevealInfo | null;
  onRevealDone?: () => void;
  onFlash?: () => void;
}

type BallView = Scene["balls"][number];

export function Arena(props: ArenaProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef(props);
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
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          drawFrame(
            ctx,
            canvas,
            propsRef.current,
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
  doneRef: { current: boolean },
  lastStartRef: { current: number | null },
  flashedRef: { current: Set<string> }
) {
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

  drawBackground(ctx);

  const { scene, phase, reveal } = props;
  if (!scene) return;

  let t = 0;
  if (phase === "reveal" && reveal) {
    const elapsed = (performance.now() - reveal.startAt) / 1000;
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
      if (a && b) drawPairRing(ctx, a, b, pair.id, t, phase === "judging");
    }
  }

  for (const ball of scene.balls) {
    drawBall(ctx, ball, t, phase === "judging" || phase === "intro");
  }

  if (phase === "reveal" && reveal) {
    for (const ev of reveal.events) {
      if (ev.t <= t && t - ev.t < 0.24) {
        const key = `${ev.a}+${ev.b}`;
        if (!flashedRef.current.has(key)) {
          flashedRef.current.add(key);
          props.onFlash?.();
        }
        const a = scene.balls.find((b) => b.id === ev.a);
        if (a) {
          const x = a.x + a.vx * ev.t;
          const y = a.y + a.vy * ev.t;
          const prog = (t - ev.t) / 0.24;
          ctx.strokeStyle = `rgba(255,255,255,${1 - prog})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(x, y, 16 + prog * 200, 0, Math.PI * 2);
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
}

function drawBackground(ctx: CanvasRenderingContext2D) {
  const grad = ctx.createLinearGradient(0, 0, 0, ARENA_H);
  grad.addColorStop(0, "#0b0e17");
  grad.addColorStop(1, "#06070d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);

  ctx.strokeStyle = "rgba(120,140,200,0.05)";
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

  const vignette = ctx.createRadialGradient(
    ARENA_W / 2,
    ARENA_H / 2,
    ARENA_H * 0.4,
    ARENA_W / 2,
    ARENA_H / 2,
    ARENA_W * 0.72
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);

  ctx.strokeStyle = "rgba(34,211,238,0.25)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, ARENA_W - 2, ARENA_H - 2);
}

function drawBall(
  ctx: CanvasRenderingContext2D,
  ball: BallView,
  t: number,
  showGuides: boolean
) {
  const x = ball.x + ball.vx * t;
  const y = ball.y + ball.vy * t;
  const bx = ball.x + ball.vx * (t - 0.45);
  const by = ball.y + ball.vy * (t - 0.45);
  const ax = ball.x + ball.vx * (t + 0.55);
  const ay = ball.y + ball.vy * (t + 0.55);

  if (showGuides && t === 0) {
    ctx.strokeStyle = hexA(ball.color, 0.3);
    ctx.lineWidth = Math.max(2, ball.r * 0.45);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(x, y);
    ctx.stroke();

    ctx.setLineDash([5, 7]);
    ctx.strokeStyle = hexA(ball.color, 0.14);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.save();
  ctx.shadowColor = ball.color;
  ctx.shadowBlur = 16;
  const g = ctx.createRadialGradient(
    x - ball.r * 0.35,
    y - ball.r * 0.4,
    ball.r * 0.15,
    x,
    y,
    ball.r
  );
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.25, ball.color);
  g.addColorStop(1, ball.color);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, ball.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, ball.r - 1, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPairRing(
  ctx: CanvasRenderingContext2D,
  a: BallView,
  b: BallView,
  id: string,
  t: number,
  strong: boolean
) {
  const color = PAIR_COLORS[id] ?? "#ffffff";
  const alpha = strong ? 0.95 : 0.4;
  ctx.strokeStyle = hexA(color, alpha);
  ctx.lineWidth = strong ? 2.5 : 1.5;
  for (const ball of [a, b]) {
    const x = ball.x + ball.vx * t;
    const y = ball.y + ball.vy * t;
    ctx.beginPath();
    ctx.arc(x, y, ball.r + 8, 0, Math.PI * 2);
    ctx.stroke();
  }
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
