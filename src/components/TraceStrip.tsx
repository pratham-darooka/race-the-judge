"use client";

import { useEffect, useRef } from "react";

export interface TraceEntry {
  id: number;
  playerMs: number;
  jevMs: number | null;
  correct: boolean;
  timeout: boolean;
}

const MACHINE = "#22d3ee";
const PLAYER = "#fbbf24";
const WRONG = "#fb7185";
const BASELINE = "rgba(148,163,184,0.35)";
const SEG_W = 26;
const HEIGHT = 64;
const DEADLINE_MS = 1600;

interface TraceStripProps {
  entries: TraceEntry[];
}

export function TraceStrip({ entries }: TraceStripProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const started = performance.now();
    let raf = 0;

    const draw = (progress: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 640;
      if (
        canvas.width !== Math.floor(w * dpr) ||
        canvas.height !== Math.floor(HEIGHT * dpr)
      ) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(HEIGHT * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, HEIGHT);

      const baseY = HEIGHT - 16;
      ctx.strokeStyle = BASELINE;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      ctx.lineTo(w, baseY);
      ctx.stroke();

      if (entries.length === 0) {
        ctx.fillStyle = "rgba(148,163,184,0.55)";
        ctx.font = "600 10px ui-monospace, monospace";
        ctx.fillText("NO SIGNAL — START THE TRACE", 10, baseY - 8);
        return;
      }

      const count = Math.max(1, Math.floor(w / SEG_W));
      const shown = entries.slice(-count);
      const totalW = Math.min(w, shown.length * SEG_W);
      const startX = w - totalW;

      shown.forEach((entry, i) => {
        const segX = startX + i * SEG_W;
        const clip = i === shown.length - 1 ? progress : 1;
        if (entry.jevMs !== null) {
          drawSpike(ctx, segX + (entry.jevMs / DEADLINE_MS) * SEG_W, baseY, MACHINE, clip);
        }
        const color = entry.correct ? PLAYER : WRONG;
        drawSpike(ctx, segX + (entry.playerMs / DEADLINE_MS) * SEG_W, baseY, color, clip);
      });
    };

    const tick = (now: number) => {
      const p = reduced ? 1 : Math.min(1, (now - started) / 260);
      draw(p);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [entries]);

  return (
    <canvas
      ref={canvasRef}
      className="h-16 w-full"
      aria-label="Trace of this session. Cyan ticks are the machine. Amber ticks are you."
    />
  );
}

function drawSpike(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  color: string,
  clip: number
) {
  const h = 28 * clip;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x, baseY - h);
  ctx.stroke();
  if (clip >= 1) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, baseY - h, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}
