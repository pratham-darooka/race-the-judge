import type { Ball, JudgePayload, Scene } from "./types";
import { ARENA_H, ARENA_W } from "./sim";

function dirWord(v: number, axis: "x" | "y"): string {
  const words = axis === "x" ? ["left", "right"] : ["up", "down"];
  return v < -0.001 ? words[0] : words[1];
}

function describeBall(b: Ball): string {
  return `${b.colorName} ball: x ${Math.round(b.x)}, y ${Math.round(
    b.y
  )}, moving ${dirWord(b.vx, "x")} ${Math.abs(b.vx).toFixed(0)} px/s, ${dirWord(
    b.vy,
    "y"
  )} ${Math.abs(b.vy).toFixed(0)} px/s, radius ${Math.round(b.r)}.`;
}

export function serializeState(scene: Scene): string {
  const lines = [
    `Arena: ${ARENA_W} wide by ${ARENA_H} tall.`,
    `${scene.balls.length} balls move at constant speed in straight lines.`,
    "Balls pass through each other; a collision happens when two balls touch.",
    "Each ball vanishes when it leaves the arena.",
  ];
  for (const b of scene.balls) lines.push(describeBall(b));
  if (scene.kind === "choice") {
    lines.push("Pairs:");
    for (const p of scene.pairs) {
      const a = scene.balls.find((b) => b.id === p.a);
      const b = scene.balls.find((b) => b.id === p.b);
      if (a && b) lines.push(`Pair ${p.id}: ${a.colorName} and ${b.colorName}.`);
    }
  }
  return lines.join("\n");
}

export function buildPayload(scene: Scene): JudgePayload {
  const stateText = serializeState(scene);
  if (scene.kind === "choice") {
    const options: { id: string; description: string }[] = scene.pairs.map(
      (p) => {
      const a = scene.balls.find((b) => b.id === p.a);
      const b = scene.balls.find((b) => b.id === p.b);
      const label = a && b ? `${a.colorName} and ${b.colorName}` : p.id;
      return { id: p.id, description: `pair ${p.id} (${label}) touches first` };
    });
    options.push({ id: "none", description: "no pair touches" });
    return { stateText, kind: "choice", options };
  }
  return { stateText, kind: "noul" };
}
