import type {
  Ball,
  CollisionEvent,
  Pair,
  Resolution,
  Scene,
  Truth,
} from "./types";

export const ARENA_W = 800;
export const ARENA_H = 520;
export const CUTOFF = 3;

const PALETTE = [
  { color: "#f87171", colorName: "red" },
  { color: "#60a5fa", colorName: "blue" },
  { color: "#4ade80", colorName: "green" },
  { color: "#facc15", colorName: "yellow" },
  { color: "#f472b6", colorName: "pink" },
  { color: "#22d3ee", colorName: "cyan" },
  { color: "#c084fc", colorName: "purple" },
  { color: "#fb923c", colorName: "orange" },
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function exitTime(b: Ball): number {
  let t = Infinity;
  if (b.vx > 0.001) t = Math.min(t, (ARENA_W - b.x) / b.vx);
  else if (b.vx < -0.001) t = Math.min(t, b.x / -b.vx);
  if (b.vy > 0.001) t = Math.min(t, (ARENA_H - b.y) / b.vy);
  else if (b.vy < -0.001) t = Math.min(t, b.y / -b.vy);
  return t;
}

function pairCollision(a: Ball, b: Ball): CollisionEvent | null {
  const dvx = a.vx - b.vx;
  const dvy = a.vy - b.vy;
  const aa = dvx * dvx + dvy * dvy;
  if (aa < 1e-9) return null;
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const bb = 2 * (dx * dvx + dy * dvy);
  const cc = dx * dx + dy * dy - (a.r + b.r) * (a.r + b.r);
  const disc = bb * bb - 4 * aa * cc;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t1 = (-bb - sq) / (2 * aa);
  const t2 = (-bb + sq) / (2 * aa);
  const t = t1 > 0.02 ? t1 : t2 > 0.02 ? t2 : -1;
  if (t <= 0) return null;
  const exit = Math.min(exitTime(a), exitTime(b));
  if (t > Math.min(exit, CUTOFF)) return null;
  return { t, a: a.id, b: b.id };
}

function closestApproach(a: Ball, b: Ball): number {
  const dvx = a.vx - b.vx;
  const dvy = a.vy - b.vy;
  const aa = dvx * dvx + dvy * dvy;
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const horizon = Math.min(exitTime(a), exitTime(b), CUTOFF);
  let t = 0;
  if (aa > 1e-9) t = Math.max(0, Math.min(horizon, -(dx * dvx + dy * dvy) / aa));
  const px = dx + dvx * t;
  const py = dy + dvy * t;
  return Math.sqrt(px * px + py * py) - (a.r + b.r);
}

function eventsFor(balls: Ball[]): CollisionEvent[] {
  const events: CollisionEvent[] = [];
  for (let i = 0; i < balls.length; i++) {
    for (let j = i + 1; j < balls.length; j++) {
      const ev = pairCollision(balls[i], balls[j]);
      if (ev) events.push(ev);
    }
  }
  events.sort((x, y) => x.t - y.t);
  return events;
}

function marginFor(balls: Ball[]): number {
  let margin = Infinity;
  for (let i = 0; i < balls.length; i++) {
    for (let j = i + 1; j < balls.length; j++) {
      margin = Math.min(margin, closestApproach(balls[i], balls[j]));
    }
  }
  return margin === Infinity ? 1000 : margin;
}

function makeBalls(n: number, r: () => number, level: number): Ball[] | null {
  const balls: Ball[] = [];
  for (let i = 0; i < n; i++) {
    const p = PALETTE[i % PALETTE.length];
    const speed = Math.min(140 + r() * 120 + (level - 1) * 14, 460);
    const angle = r() * Math.PI * 2;
    const ball: Ball = {
      id: `b${i}`,
      color: p.color,
      colorName: p.colorName,
      x: 70 + r() * (ARENA_W - 140),
      y: 60 + r() * (ARENA_H - 120),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 13 + r() * 7,
    };
    for (const other of balls) {
      const dx = ball.x - other.x;
      const dy = ball.y - other.y;
      const min = ball.r + other.r + 34;
      if (dx * dx + dy * dy < min * min) return null;
    }
    balls.push(ball);
  }
  return balls;
}

function missBand(level: number): [number, number] {
  if (level === 1) return [55, 400];
  if (level === 2) return [22, 60];
  if (level === 3) return [8, 42];
  if (level === 4) return [3, 26];
  const step = Math.floor((level - 5) / 2);
  const lo = Math.max(0, 4 - step);
  const hi = Math.max(3, 16 - (level - 5) * 2);
  return [lo, hi];
}

function hitBand(level: number): [number, number] {
  const lo = Math.max(0.45, 1.0 - level * 0.02);
  return [lo, 2.5];
}

export function generateScene(
  level: number,
  chaosRequested: boolean,
  seed: number
): Scene {
  const r = mulberry32(seed);
  const lvl = Math.max(1, level);
  const useChoice = lvl >= 3 && r() < 0.65;
  const wantHit = r() < (useChoice ? 0.75 : 0.5);

  const baseCount = useChoice
    ? 6
    : Math.min(2 + Math.floor((lvl - 1) / 2), 8);
  const chaos = chaosRequested && !useChoice;
  const n = Math.min(baseCount + (chaos ? 2 : 0), 8);

  let balls: Ball[] | null = null;
  for (let attempt = 0; attempt < 400; attempt++) {
    const candidate = makeBalls(n, r, lvl);
    if (!candidate) continue;
    const events = eventsFor(candidate);
    const margin = marginFor(candidate);
    const hit = events.length > 0;
    if (hit !== wantHit) continue;

    let valid = false;
    if (useChoice) {
      const pairEvents = pairHitMap(candidate);
      if (wantHit) {
        valid =
          events.length === 1 && pairEvents.some(([id]) => id === firstOf(events));
      } else {
        valid = events.length === 0;
      }
      if (valid && !wantHit) {
        const [lo, hi] = missBand(lvl);
        valid = margin >= lo && margin <= hi;
      }
    } else if (hit) {
      const [lo, hi] = hitBand(lvl);
      valid = events[0].t >= lo && events[0].t <= hi;
      if (valid && events.length > 1) {
        valid = events[1].t - events[0].t > 0.3;
      }
    } else {
      const [lo, hi] = missBand(lvl);
      valid = margin >= lo && margin <= hi;
    }
    if (valid) {
      balls = candidate;
      break;
    }
  }

  if (!balls) {
    balls = fallbackScene(n, wantHit, r);
  }

  const pairs: Pair[] = [];
  if (useChoice) {
    pairs.push({ id: "A", a: balls[0].id, b: balls[1].id });
    pairs.push({ id: "B", a: balls[2].id, b: balls[3].id });
    pairs.push({ id: "C", a: balls[4].id, b: balls[5].id });
  }

  return {
    seed,
    level: lvl,
    kind: useChoice ? "choice" : "noul",
    chaos,
    balls,
    pairs,
  };
}

function firstOf(events: CollisionEvent[]): string {
  const ids = [events[0].a, events[0].b].sort();
  return ids.join("+");
}

function pairHitMap(balls: Ball[]): [string, CollisionEvent][] {
  const out: [string, CollisionEvent][] = [];
  for (let i = 0; i < balls.length; i += 2) {
    const ev = pairCollision(balls[i], balls[i + 1]);
    if (ev) out.push([[balls[i].id, balls[i + 1].id].sort().join("+"), ev]);
  }
  return out;
}

function fallbackScene(n: number, wantHit: boolean, r: () => number): Ball[] {
  const mk = (i: number, x: number, y: number, vx: number, vy: number): Ball => {
    const p = PALETTE[i % PALETTE.length];
    return { id: `b${i}`, color: p.color, colorName: p.colorName, x, y, vx, vy, r: 16 };
  };
  const balls = [mk(0, 150, 260, 220, 0), mk(1, 650, wantHit ? 260 : 200, -220, 0)];
  for (let i = 2; i < n; i++) {
    const angle = r() * Math.PI * 2;
    const speed = 160 + r() * 80;
    const p = PALETTE[i % PALETTE.length];
    balls.push({
      id: `b${i}`,
      color: p.color,
      colorName: p.colorName,
      x: 200 + r() * 400,
      y: 400 + r() * 60,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 15,
    });
  }
  return balls;
}

export function resolveScene(scene: Scene): Resolution {
  const events = eventsFor(scene.balls);
  const margin = marginFor(scene.balls);
  const first = events.length > 0 ? events[0] : null;
  const hit = first !== null;

  let truth: Truth = hit ? "yes" : "no";
  if (scene.kind === "choice") {
    const firstIds = first ? [first.a, first.b].sort().join("+") : "";
    let winner: Pair["id"] | null = null;
    for (const p of scene.pairs) {
      const ids = [p.a, p.b].sort().join("+");
      if (firstIds === ids) winner = p.id;
    }
    truth = winner ?? "none";
  }

  return { hit, first, events, margin, truth };
}
