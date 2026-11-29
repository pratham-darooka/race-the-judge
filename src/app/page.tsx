import { Game } from "@/components/Game";
import {
  ChipIcon,
  CrosshairIcon,
  FlameIcon,
  TargetIcon,
} from "@/components/icons";

const RULES = [
  {
    num: "01",
    icon: <CrosshairIcon className="size-5" />,
    title: "The sweep",
    body: "You and the machine judge the same frozen frame at the same instant. First correct answer wins.",
  },
  {
    num: "02",
    icon: <TargetIcon className="size-5" />,
    title: "The call",
    body: "Speed without accuracy costs a life. You hold three. The machine never blinks.",
  },
  {
    num: "03",
    icon: <FlameIcon className="size-5" />,
    title: "The streak",
    body: "Correct and faster builds your multiplier to ×10. One wrong call resets it.",
  },
  {
    num: "04",
    icon: <ChipIcon className="size-5" />,
    title: "The chip",
    body: "Beat it to earn chips. Bet them at 3×. Or buy decoy chaos at 1.5× points.",
  },
];

const SPEC = [
  {
    label: "Latency",
    value: "70–500 ms per decision",
    note: "The variance is the game.",
  },
  {
    label: "Input",
    value: "Typed state. No pixels.",
    note: "Same facts you see, distilled to text.",
  },
  {
    label: "Levels",
    value: "No cap.",
    note: "More balls, more speed, tighter grazes. Forever.",
  },
  {
    label: "Cost",
    value: "Fractions of a cent per round.",
    note: "Every duel is a real call to a real model.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 md:py-12">
      <section aria-label="The instrument">
        <div className="mb-4 flex items-end justify-between gap-4 border-b border-slate-700/60 pb-2">
          <p className="font-mono text-[11px] tracking-[0.3em] text-cyan-400 uppercase">
            rec no. 004 · live trace
          </p>
          <p className="hidden font-mono text-[11px] text-slate-500 sm:block">
            sweep 3.0 s · sector collision
          </p>
        </div>
        <Game />
      </section>

      <section aria-label="Operating instructions" className="sheet mt-16 px-3 md:px-6">
        <div className="mb-6 flex items-end justify-between gap-4 border-b border-slate-700/60 pb-2">
          <h2 className="font-display text-xl font-bold text-white md:text-2xl">
            Operating instructions
          </h2>
          <p className="font-mono text-[11px] text-slate-500">sheet 02</p>
        </div>
        <ol className="grid gap-px bg-slate-700/30 sm:grid-cols-2">
          {RULES.map((rule) => (
            <li key={rule.num} className="bg-[#070910] p-6 md:p-8">
              <div className="flex items-start justify-between gap-4">
                <span className="text-cyan-400">{rule.icon}</span>
                <span className="font-mono text-xs text-slate-600">
                  {rule.num}
                </span>
              </div>
              <h3 className="mt-6 font-display text-lg font-bold text-white">
                {rule.title}
              </h3>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-400">
                {rule.body}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="The machine specification" className="sheet mt-16 px-3 md:px-6">
        <div className="mb-6 flex items-end justify-between gap-4 border-b border-slate-700/60 pb-2">
          <h2 className="font-display text-xl font-bold text-white md:text-2xl">
            The machine
          </h2>
          <p className="font-mono text-[11px] text-slate-500">
            sheet 03 · specification
          </p>
        </div>
        <dl className="border-y border-slate-700/60">
          {SPEC.map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-1 gap-1 border-b border-slate-800 py-4 last:border-b-0 md:grid-cols-[140px_1fr_auto] md:items-baseline md:gap-6"
            >
              <dt className="font-mono text-[11px] tracking-[0.25em] text-slate-500 uppercase">
                {row.label}
              </dt>
              <dd className="font-display text-base font-semibold text-white md:text-lg">
                {row.value}
              </dd>
              <dd className="text-sm text-slate-500">{row.note}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 font-mono text-xs text-slate-500">
          Built on{" "}
          <a
            href="https://typesafe.ai"
            target="_blank"
            rel="noopener noreferrer"
            className="text-cyan-400 underline decoration-cyan-400/40 underline-offset-4 hover:text-cyan-300"
          >
            Jev — TypeSafe AI
          </a>
          . Each round is one real decision call.
        </p>
      </section>

      <footer className="mt-16 flex flex-col gap-2 border-t border-slate-800 pt-6 md:flex-row md:items-center md:justify-between">
        <p className="font-mono text-[11px] text-slate-500">
          RACE THE JUDGE — TRACE RECORDER
        </p>
        <div className="flex gap-4 font-mono text-[11px]">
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
