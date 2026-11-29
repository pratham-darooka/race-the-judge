export interface Ball {
  id: string;
  color: string;
  colorName: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export interface Pair {
  id: "A" | "B" | "C";
  a: string;
  b: string;
}

export type RoundKind = "noul" | "choice";

export interface Scene {
  seed: number;
  level: number;
  kind: RoundKind;
  chaos: boolean;
  balls: Ball[];
  pairs: Pair[];
}

export interface CollisionEvent {
  t: number;
  a: string;
  b: string;
}

export type Truth = "yes" | "no" | "A" | "B" | "C" | "none";

export interface Resolution {
  hit: boolean;
  first: CollisionEvent | null;
  events: CollisionEvent[];
  margin: number;
  truth: Truth;
}

export interface JudgePayload {
  stateText: string;
  kind: RoundKind;
  options?: { id: string; description: string }[];
}

export interface JudgeResult {
  ok: boolean;
  code?: string;
  error?: string;
  noul?: number;
  choice?: string;
  confidence?: number;
  probabilities?: Record<string, number>;
  jevMs?: number;
}

export interface VerdictData {
  headline: string;
  sub: string;
  points: number;
  streakDelta: "up" | "reset";
  chipDelta: number;
  lifeDelta: number;
  playerMs: number;
  jevMs: number | null;
  playerCorrect: boolean;
  jevCorrect: boolean | null;
  jevProbText: string | null;
  photo: boolean;
  jevBlinked: boolean;
  timeout: boolean;
}

export interface RunStats {
  bestStreak: number;
  bestScore: number;
  runs: number;
  roundsPlayed: number;
  playerCorrect: number;
  playerTotal: number;
  jevCorrect: number;
  jevTotal: number;
  playerBeats: number;
  jevBeats: number;
  photoFinishes: number;
  sumPlayerMs: number;
  sumJevMs: number;
  chips: number;
  muted: boolean;
}
