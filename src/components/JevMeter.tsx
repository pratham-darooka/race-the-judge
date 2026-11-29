"use client";

import { useEffect, useState } from "react";

export type JevStatus = "idle" | "thinking" | "landed" | "failed";

interface JevMeterProps {
  status: JevStatus;
  landedMs: number | null;
  roundStart: number | null;
}

export function JevMeter({ status, landedMs, roundStart }: JevMeterProps) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (status !== "thinking") return;
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      if (now - last > 33) {
        last = now;
        setElapsed(roundStart ? now - roundStart : 0);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [status, roundStart]);

  const fill =
    status === "landed" ? 100 : Math.min(100, (elapsed / 260) * 100);
  const label =
    status === "landed"
      ? `ANSWERED · ${landedMs ?? "?"} ms`
      : status === "failed"
        ? "NO ANSWER"
        : "IS JUDGING";
  const live = status === "thinking" ? Math.round(elapsed) : null;

  return (
    <div className="flex w-full items-center gap-3">
      <div className="flex shrink-0 items-center gap-2">
        <span
          className={`inline-block size-2 rounded-full ${
            status === "thinking"
              ? "animate-pulse bg-cyan-400"
              : status === "landed"
                ? "bg-emerald-400"
                : status === "failed"
                  ? "bg-rose-500"
                  : "bg-slate-600"
          }`}
          aria-hidden
        />
        <span className="font-mono text-[11px] font-semibold tracking-[0.18em] text-slate-400 uppercase">
          THE MACHINE
        </span>
      </div>
      <div
        className="relative h-2 flex-1 overflow-hidden rounded-full bg-slate-800/80"
        role="progressbar"
        aria-label="Jev thinking progress"
        aria-valuenow={Math.round(fill)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-75 ease-linear ${
            status === "landed"
              ? "bg-emerald-400"
              : status === "failed"
                ? "bg-rose-500"
                : "bg-gradient-to-r from-cyan-500 to-cyan-300"
          }`}
          style={{ width: `${fill}%` }}
        />
        {status === "thinking" && (
          <div className="shimmer absolute inset-0" aria-hidden />
        )}
      </div>
      <div className="w-28 shrink-0 text-right font-mono text-[11px] text-slate-300">
        {live !== null && <span>{live} ms</span>}
        {status === "landed" && (
          <span className="font-bold text-emerald-400">{label}</span>
        )}
        {status === "failed" && (
          <span className="font-bold text-rose-400">{label}</span>
        )}
        {status === "idle" && <span className="text-slate-500">{label}</span>}
      </div>
    </div>
  );
}
