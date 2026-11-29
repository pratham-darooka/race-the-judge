import { Game } from "@/components/Game";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-20 px-4 py-8 md:py-12">
      <section aria-label="The duel">
        <p className="mb-6 text-center font-mono text-xs tracking-[0.3em] text-cyan-400 uppercase">
          a speed-of-thought duel with a machine
        </p>
        <Game />
      </section>

      <section aria-label="How it works">
        <h2 className="mb-6 text-center font-display text-2xl font-bold text-white md:text-3xl">
          Four rules. Infinite depth.
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <RuleCard
            icon="⚡"
            title="The race"
            body="You and the machine get the same frozen frame at the same instant. Both of you judge it. First correct answer wins."
          />
          <RuleCard
            icon="🎯"
            title="Be right"
            body="The simulation already knows the truth. Speed without accuracy costs a life. You start with three."
          />
          <RuleCard
            icon="🔥"
            title="Build streaks"
            body="Correct and faster than the machine builds your streak. The multiplier climbs to ×10. Losing resets it."
          />
          <RuleCard
            icon="◆"
            title="Bet the chips"
            body="Beat the machine to earn chips. Bet them for a 3× payout, or spend one on decoy chaos at 1.5× points."
          />
        </div>
      </section>

      <section aria-label="The machine">
        <h2 className="mb-6 text-center font-display text-2xl font-bold text-white md:text-3xl">
          Your opponent is real
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Fact
            value="~200 ms"
            label="The machine answers in 70–500 ms. The variance is the game."
          />
          <Fact
            value="typed state"
            label="The machine reads a distilled text state each round. No pixels. Same facts you see."
          />
          <Fact
            value="infinite"
            label="Levels never stop. More balls, more speed, tighter near-misses. Forever."
          />
        </div>
        <p className="mt-6 text-center font-mono text-xs text-slate-500">
          Built on{" "}
          <a
            href="https://typesafe.ai"
            target="_blank"
            rel="noopener noreferrer"
            className="text-cyan-400 underline decoration-cyan-400/40 underline-offset-4 hover:text-cyan-300"
          >
            Jev — TypeSafe AI
          </a>
          . Each round costs a fraction of a cent.
        </p>
      </section>

      <footer className="flex flex-col items-center gap-3 border-t border-slate-800 pt-8 text-center">
        <p className="font-mono text-xs text-slate-500">
          RACE THE JUDGE · out-decide an AI in 200 ms
        </p>
        <div className="flex gap-4 font-mono text-xs">
          <a
            href="https://github.com/pratham-darooka/race-the-judge"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-400 underline decoration-slate-600 underline-offset-4 hover:text-white"
          >
            GitHub
          </a>
          <a
            href="https://docs.typesafe.ai"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-400 underline decoration-slate-600 underline-offset-4 hover:text-white"
          >
            TypeSafe docs
          </a>
        </div>
      </footer>
    </main>
  );
}

function RuleCard({
  icon,
  title,
  body,
}: {
  icon: string;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
      <div className="mb-2 text-2xl" aria-hidden>
        {icon}
      </div>
      <h3 className="font-display text-lg font-bold text-white">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-slate-400">{body}</p>
    </div>
  );
}

function Fact({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5 text-center">
      <div className="bg-gradient-to-r from-cyan-300 to-cyan-500 bg-clip-text font-mono text-2xl font-bold text-transparent">
        {value}
      </div>
      <p className="mt-2 text-sm leading-relaxed text-slate-400">{label}</p>
    </div>
  );
}
