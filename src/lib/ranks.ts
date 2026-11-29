export interface Rank {
  min: number;
  name: string;
}

export const RANKS: Rank[] = [
  { min: 0, name: "Copper Reflex" },
  { min: 3, name: "Iron Nerve" },
  { min: 10, name: "Steel Judgment" },
  { min: 25, name: "Titan Synapse" },
  { min: 50, name: "Neon Mind" },
  { min: 100, name: "Plasma Mind" },
  { min: 250, name: "Singularity" },
];

export function rankFor(duelsWon: number): Rank {
  let current = RANKS[0];
  for (const rank of RANKS) {
    if (duelsWon >= rank.min) current = rank;
  }
  return current;
}
