import type { RunStats } from "./types";

const KEY = "rtj-stats-v1";

export function defaultStats(): RunStats {
  return {
    bestStreak: 0,
    bestScore: 0,
    runs: 0,
    roundsPlayed: 0,
    playerCorrect: 0,
    playerTotal: 0,
    jevCorrect: 0,
    jevTotal: 0,
    playerBeats: 0,
    jevBeats: 0,
    photoFinishes: 0,
    sumPlayerMs: 0,
    sumJevMs: 0,
    chips: 0,
    muted: false,
  };
}

export function loadStats(): RunStats {
  if (typeof window === "undefined") return defaultStats();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return defaultStats();
    const parsed = JSON.parse(raw) as Partial<RunStats>;
    return { ...defaultStats(), ...parsed };
  } catch {
    return defaultStats();
  }
}

export function saveStats(stats: RunStats): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(stats));
  } catch {
    // Storage may be unavailable. The run continues without persistence.
  }
}
