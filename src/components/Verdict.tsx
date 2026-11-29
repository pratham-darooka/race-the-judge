"use client";

import type { VerdictData } from "@/lib/types";

interface VerdictProps {
  verdict: VerdictData;
  runOver: boolean;
  onNext: () => void;
}

export function Verdict({ verdict, runOver, onNext }: VerdictProps) {
  const tone = verdict.timeout
    ? "rose"
    : verdict.playerCorrect
      ? verdict.photo
        ? "amber"
        : "emerald"
      : "rose";
  const toneText =
    tone === "emerald"
      ? "text-emerald-400"
      : tone === "amber"
        ? "text-amber-400"
        : "text-rose-400";

  return (
    <div
      className="animate-pop absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 rounded-xl bg-[#05060b]/80 p-4 backdrop-blur-sm"
      role="status"
    >
      <div className={`text-center font-mono text-[11px] tracking-[0.3em] uppercase ${toneText}`}>
        {verdict.photo ? "photo finish" : "round settled"}
      </div>
      <h2
        className={`text-center font-display text-3xl font-bold tracking-tight text-white md:text-4xl ${toneText}`}
      >
        {verdict.headline}
      </h2>
      <p className="text-center text-sm text-slate-400">{verdict.sub}</p>

      <div className="flex items-center gap-4 font-mono text-sm">
        <div className="rounded-lg border border-slate-700/60 bg-slate-900/70 px-4 py-2 text-center">
          <div className="text-[10px] tracking-widest text-slate-500 uppercase">you</div>
          <div className="text-lg font-bold text-white">{verdict.playerMs.toFixed(0)} ms</div>
        </div>
        <div className="rounded-lg border border-slate-700/60 bg-slate-900/70 px-4 py-2 text-center">
          <div className="text-[10px] tracking-widest text-slate-500 uppercase">jev</div>
          <div className="text-lg font-bold text-cyan-300">
            {verdict.jevMs === null ? "—" : `${verdict.jevMs.toFixed(0)} ms`}
          </div>
        </div>
      </div>

      {verdict.jevProbText && (
        <div className="font-mono text-xs text-slate-400">{verdict.jevProbText}</div>
      )}

      {verdict.points > 0 && (
        <div className="animate-rise font-mono text-2xl font-bold text-amber-300">
          +{verdict.points} pts
        </div>
      )}
      {verdict.chipDelta > 0 && (
        <div className="animate-rise font-mono text-xs font-semibold text-cyan-300">
          +{verdict.chipDelta} chaos chip{verdict.chipDelta > 1 ? "s" : ""}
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
