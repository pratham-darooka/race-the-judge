"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { RunStats } from "@/lib/types";

export interface ShareData {
  bestStreak: number;
  score: number;
  duels: number;
  jevAcc: number | null;
  playerAcc: number | null;
  url: string;
}

interface ShareCardProps {
  data: ShareData;
}

function drawCard(canvas: HTMLCanvasElement, data: ShareData) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, "#0b0e17");
  bg.addColorStop(1, "#05060b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  ctx.strokeStyle = "rgba(120,140,200,0.06)";
  for (let x = 0; x < 1200; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 630);
    ctx.stroke();
  }
  for (let y = 0; y < 630; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1200, y);
    ctx.stroke();
  }

  const glow = ctx.createRadialGradient(600, 240, 40, 600, 240, 480);
  glow.addColorStop(0, "rgba(34,211,238,0.22)");
  glow.addColorStop(1, "rgba(34,211,238,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1200, 630);

  ctx.textAlign = "center";
  ctx.fillStyle = "#22d3ee";
  ctx.font = "600 28px ui-monospace, monospace";
  ctx.fillText("RACE THE JUDGE", 600, 90);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 84px ui-monospace, monospace";
  ctx.fillText("I OUT-JUDGED JEV", 600, 250);

  ctx.font = "500 30px ui-monospace, monospace";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(
    `${data.duels} duels won against the machine in 200 milliseconds`,
    600,
    310
  );

  const stats = [
    { label: "BEST STREAK", value: String(data.bestStreak), color: "#fbbf24" },
    { label: "SCORE", value: String(data.score), color: "#4ade80" },
    {
      label: "JEV ACCURACY",
      value: data.jevAcc === null ? "—" : `${Math.round(data.jevAcc * 100)}%`,
      color: "#22d3ee",
    },
    {
      label: "YOUR ACCURACY",
      value:
        data.playerAcc === null ? "—" : `${Math.round(data.playerAcc * 100)}%`,
      color: "#c084fc",
    },
  ];
  const w = 240;
  const gap = 28;
  const total = stats.length * w + (stats.length - 1) * gap;
  let x = (1200 - total) / 2 + w / 2;
  for (const s of stats) {
    ctx.fillStyle = s.color;
    ctx.font = "700 56px ui-monospace, monospace";
    ctx.fillText(s.value, x, 440);
    ctx.fillStyle = "#64748b";
    ctx.font = "600 20px ui-monospace, monospace";
    ctx.fillText(s.label, x, 480);
    x += w + gap;
  }

  ctx.fillStyle = "#475569";
  ctx.font = "500 22px ui-monospace, monospace";
  ctx.fillText(data.url, 600, 570);
}

export function ShareCard({ data }: ShareCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) drawCard(canvas, data);
  }, [data]);

  const text = useMemo(
    () =>
      `I out-judged Jev on Race the Judge — best streak ${data.bestStreak}, score ${data.score}, ${data.duels} duels won. Can you beat the machine? ${data.url}`,
    [data]
  );

  function download() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const anchor = document.createElement("a");
    anchor.href = canvas.toDataURL("image/png");
    anchor.download = "race-the-judge.png";
    anchor.click();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable. The download still works.
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas
        ref={canvasRef}
        width={1200}
        height={630}
        className="w-full max-w-md rounded-lg border border-slate-700/60"
        aria-label="Your Race the Judge results card"
      />
      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={download}
          className="rounded-lg bg-cyan-500 px-4 py-2 font-display text-sm font-bold text-black transition-transform hover:scale-105 active:scale-95"
        >
          Download card
        </button>
        <button
          type="button"
          onClick={copy}
          className="rounded-lg border border-slate-600 px-4 py-2 font-display text-sm font-bold text-slate-200 transition-transform hover:scale-105 active:scale-95"
        >
          {copied ? "Copied" : "Copy brag"}
        </button>
      </div>
    </div>
  );
}

export function GameOverStats({
  session,
  lifetime,
}: {
  session: ShareData;
  lifetime: RunStats;
}) {
  const rows = [
    { label: "Final score", value: String(session.score) },
    { label: "Best streak (run)", value: String(session.bestStreak) },
    { label: "Duels won vs Jev", value: String(session.duels) },
    { label: "Lifetime best streak", value: String(lifetime.bestStreak) },
    { label: "Chaos chips banked", value: String(lifetime.chips) },
    {
      label: "Jev lifetime accuracy",
      value:
        lifetime.jevTotal > 0
          ? `${Math.round((lifetime.jevCorrect / lifetime.jevTotal) * 100)}%`
          : "—",
    },
    {
      label: "Your lifetime accuracy",
      value:
        lifetime.playerTotal > 0
          ? `${Math.round((lifetime.playerCorrect / lifetime.playerTotal) * 100)}%`
          : "—",
    },
    {
      label: "Average duel (you vs Jev)",
      value:
        lifetime.playerBeats + lifetime.jevBeats > 0
          ? `${lifetime.playerBeats}–${lifetime.jevBeats}`
          : "—",
    },
  ];
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-700/60 bg-slate-700/60 md:grid-cols-4">
      {rows.map((r) => (
        <div key={r.label} className="bg-slate-900/80 px-4 py-3">
          <dt className="font-mono text-[10px] tracking-widest text-slate-500 uppercase">
            {r.label}
          </dt>
          <dd className="mt-1 font-mono text-xl font-bold text-white">
            {r.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
