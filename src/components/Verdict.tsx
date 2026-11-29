"use client";

import { useEffect, useState } from "react";
import type { VerdictData } from "@/lib/types";

const DEADLINE_MS = 1600;
const CONFETTI_COLORS = ["#22d3ee", "#fbbf24", "#4ade80", "#e879f9", "#fb7185"];

interface VerdictProps {
  verdict: VerdictData;
  runOver: boolean;
  onNext: () => void;
  onInteract?: () => void;
}

function ease(p: number): number {
  return 1 - Math.pow(1 - p, 3);
}

export function Verdict({ verdict, runOver, onNext, onInteract }: VerdictProps) {
  const [displayPoints, setDisplayPoints] = useState(0);
  const [widths, setWidths] = useState({ you: 0, machine: 0 });

  useEffect(() => {
    let raf = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      if (start === null) start = now;
      const p = Math.min(1, (now - start) / 480);
      const e = ease(p);
      setDisplayPoints(Math.round(e * verdict.points));
      setWidths({
        you: e * Math.min(100, (verdict.playerMs / DEADLINE_MS) * 100),
        machine:
          verdict.jevMs === null
            ? 0
            : e * Math.min(100, (verdict.jevMs / DEADLINE_MS) * 100),
      });
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [verdict]);

  const beat =
    verdict.playerCorrect &&
    verdict.jevMs !== null &&
    verdict.playerMs < verdict.jevMs;
  const gap = verdict.jevMs === null ? null : verdict.jevMs - verdict.playerMs;

  const tone = verdict.timeout
    ? "rose"
    : verdict.playerCorrect
      ? verdict.photo
        ? "amber"
        : "emerald"
      : "rose";
  const headlineClass =
    tone === "emerald"
      ? "from-emerald-300 via-white to-emerald-400"
      : tone === "amber"
        ? "from-amber-300 via-white to-amber-400"
        : "from-rose-300 via-white to-rose-400";
  const toneText =
    tone === "emerald"
      ? "text-emerald-400"
      : tone === "amber"
        ? "text-amber-400"
        : "text-rose-400";

  const pieces = beat
    ? Array.from({ length: 26 }, (_, i) => ({
        left: (i * 137) % 100,
        delay: (i % 7) * 0.05,
        dur: 0.9 + (i % 5) * 0.16,
        size: 6 + (i % 4) * 2,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        spin: (i * 47) % 360,
      }))
    : [];

  return (
    <div
      className="animate-pop absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 overflow-hidden rounded-xl bg-[#05060b]/88 p-4 backdrop-blur-sm"
      role="status"
      onPointerEnter={onInteract}
      onPointerDown={onInteract}
    >
      {pieces.map((p, i) => (
        <span
          key={i}
          aria-hidden
          className="confetti-piece"
          style={{
            left: `${p.left}%`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
            width: p.size,
            height: p.size,
            background: p.color,
            ["--spin" as string]: `${p.spin}deg`,
          }}
        />
      ))}

      <div
        className={`text-center font-mono text-[11px] tracking-[0.3em] uppercase ${toneText}`}
      >
        {verdict.photo ? "photo finish" : "round settled"}
      </div>
      <h2
        className={`bg-gradient-to-r ${headlineClass} bg-clip-text text-center font-display text-3xl font-bold tracking-tight text-transparent md:text-5xl`}
      >
        {verdict.headline}
      </h2>
      <p className="max-w-md text-center text-sm text-slate-400">{verdict.sub}</p>

      <div className="w-full max-w-sm space-y-2 font-mono">
        <RaceBar
          label="YOU"
          ms={verdict.playerMs}
          width={widths.you}
          color="bg-gradient-to-r from-emerald-500 to-emerald-300"
          text="text-emerald-300"
        />
        <RaceBar
          label="THE MACHINE"
          ms={verdict.jevMs}
          width={widths.machine}
          color="bg-gradient-to-r from-cyan-500 to-cyan-300"
          text="text-cyan-300"
        />
      </div>

      {gap !== null && beat && (
        <div
          className={`rounded-full border px-3 py-1 font-mono text-xs font-bold ${
            verdict.photo
              ? "border-amber-400/60 bg-amber-400/10 text-amber-300"
              : "border-emerald-400/60 bg-emerald-400/10 text-emerald-300"
          }`}
        >
          YOU WERE {Math.round(gap)} ms FASTER
        </div>
      )}
      {gap !== null && !beat && !verdict.timeout && verdict.playerCorrect && (
        <div className="rounded-full border border-cyan-400/60 bg-cyan-400/10 px-3 py-1 font-mono text-xs font-bold text-cyan-300">
          THE MACHINE LANDED {Math.round(-gap)} ms SOONER
        </div>
      )}

      {verdict.jevProbText && (
        <div className="font-mono text-xs text-slate-400">{verdict.jevProbText}</div>
      )}

      {verdict.points > 0 && (
        <div className="font-mono text-3xl font-bold text-amber-300 tabular-nums">
          +{displayPoints} pts
        </div>
      )}
      {verdict.chipDelta > 0 && (
        <div className="animate-rise font-mono text-xs font-semibold text-cyan-300">
          +{verdict.chipDelta} chip{verdict.chipDelta > 1 ? "s" : ""}
        </div>
      )}

      <button
        type="button"
        onClick={onNext}
        autoFocus
        className="mt-1 rounded-xl bg-white px-8 py-3 font-display text-sm font-bold tracking-wide text-black transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none active:scale-95"
      >
        {runOver ? "See results" : "Next round"}
        <kbd className="ml-2 rounded bg-black/10 px-1.5 py-0.5 font-mono text-[10px]">
          ↵
        </kbd>
      </button>
    </div>
  );
}

function RaceBar({
  label,
  ms,
  width,
  color,
  text,
}: {
  label: string;
  ms: number | null;
  width: number;
  color: string;
  text: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-28 shrink-0 text-right text-[10px] tracking-widest text-slate-500">
        {label}
      </span>
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-800/90">
        <div
          className={`h-full rounded-full ${color}`}
          style={{ width: `${width}%` }}
        />
      </div>
      <span className={`w-20 shrink-0 font-mono text-xs font-bold ${text}`}>
        {ms === null ? "—" : `${ms.toFixed(0)} ms`}
      </span>
    </div>
  );
}
