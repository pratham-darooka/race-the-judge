"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Arena, type RevealInfo } from "./Arena";
import { JevMeter, type JevStatus } from "./JevMeter";
import { Verdict } from "./Verdict";
import { GameOverStats, ShareCard, type ShareData } from "./ShareCard";
import { buildPayload } from "@/lib/serialize";
import { generateScene, resolveScene } from "@/lib/sim";
import { isMuted, setMuted, sfx } from "@/lib/sound";
import { loadStats, saveStats } from "@/lib/stats";
import type {
  JudgeResult,
  Resolution,
  RunStats,
  Scene,
  Truth,
  VerdictData,
} from "@/lib/types";

type Phase = "intro" | "judging" | "reveal" | "verdict" | "gameover";

const DEADLINE_MS = 1600;
const MAX_LIVES = 3;
const JEV_FETCH_TIMEOUT = 4500;
const PHOTO_MS = 45;

interface Hud {
  score: number;
  streak: number;
  lives: number;
  level: number;
  chips: number;
}

const EMPTY_HUD: Hud = {
  score: 0,
  streak: 0,
  lives: MAX_LIVES,
  level: 1,
  chips: 0,
};

export function Game() {
  const [phase, setPhase] = useState<Phase>("intro");
  const [scene, setScene] = useState<Scene | null>(null);
  const [hud, setHud] = useState<Hud>({ ...EMPTY_HUD });
  const [jevStatus, setJevStatus] = useState<JevStatus>("idle");
  const [jevLandedMs, setJevLandedMs] = useState<number | null>(null);
  const [playerAnswer, setPlayerAnswer] = useState<Truth | null>(null);
  const [playerMs, setPlayerMs] = useState<number | null>(null);
  const [verdict, setVerdict] = useState<VerdictData | null>(null);
  const [reveal, setReveal] = useState<RevealInfo | null>(null);
  const [roundKey, setRoundKey] = useState(0);
  const [keyConfigured, setKeyConfigured] = useState<boolean | null>(null);
  const [muted, setMutedState] = useState(isMuted());
  const [shaking, setShaking] = useState(false);
  const [share, setShare] = useState<ShareData | null>(null);

  const phaseRef = useRef<Phase>("intro");
  const sceneRef = useRef<Scene | null>(null);
  const resRef = useRef<Resolution | null>(null);
  const t0Ref = useRef(0);
  const playerMsRef = useRef<number | null>(null);
  const playerAnsRef = useRef<Truth | null>(null);
  const jevDoneRef = useRef(false);
  const jevResultRef = useRef<JudgeResult | null>(null);
  const jevMsBrowserRef = useRef<number | null>(null);
  const finalizedRef = useRef(false);
  const deadlineTimerRef = useRef<number | null>(null);
  const chaosPendingRef = useRef(false);
  const scoreRef = useRef(0);
  const streakRef = useRef(0);
  const livesRef = useRef(MAX_LIVES);
  const roundRef = useRef(0);
  const runBestStreakRef = useRef(0);
  const runDuelsRef = useRef(0);
  const statsRef = useRef<RunStats>(loadStats());
  const reducedMotionRef = useRef(false);
  const verdictRef = useRef<VerdictData | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    reducedMotionRef.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    setMuted(statsRef.current.muted);
    setMutedState(statsRef.current.muted);
    fetch("/api/judge")
      .then((r) => r.json())
      .then((d: { keyConfigured?: boolean }) =>
        setKeyConfigured(Boolean(d.keyConfigured))
      )
      .catch(() => setKeyConfigured(false));
    return () => {
      if (deadlineTimerRef.current !== null) {
        window.clearTimeout(deadlineTimerRef.current);
      }
    };
  }, []);

  function updateStats(fn: (s: RunStats) => void) {
    const s = { ...statsRef.current };
    fn(s);
    statsRef.current = s;
    saveStats(s);
  }

  const startRun = useCallback(() => {
    if (keyConfigured === false) return;
    scoreRef.current = 0;
    streakRef.current = 0;
    livesRef.current = MAX_LIVES;
    roundRef.current = 0;
    runBestStreakRef.current = 0;
    runDuelsRef.current = 0;
    chaosPendingRef.current = false;
    setHud({ ...EMPTY_HUD });
    setVerdict(null);
    setShare(null);
    updateStats((s) => {
      s.runs += 1;
    });
    sfx.start();
    nextRound();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyConfigured]);

  function nextRound() {
    roundRef.current += 1;
    const level = Math.min(6, 1 + Math.floor((roundRef.current - 1) / 3));
    const seed =
      (Date.now() ^ (roundRef.current * 2654435761)) >>> 0;
    const s = generateScene(level, chaosPendingRef.current, seed);
    if (s.chaos) chaosPendingRef.current = false;
    const r = resolveScene(s);
    sceneRef.current = s;
    resRef.current = r;

    t0Ref.current = performance.now();
    playerMsRef.current = null;
    playerAnsRef.current = null;
    jevDoneRef.current = false;
    jevResultRef.current = null;
    jevMsBrowserRef.current = null;
    finalizedRef.current = false;
    verdictRef.current = null;

    setScene(s);
    setPlayerAnswer(null);
    setPlayerMs(null);
    setVerdict(null);
    setReveal(null);
    setJevStatus("thinking");
    setJevLandedMs(null);
    setRoundKey((k) => k + 1);
    setHud((h) => ({
      ...h,
      level,
      chips: statsRef.current.chips,
    }));
    setPhase("judging");
    sfx.tick();
    fireJev(s);

    deadlineTimerRef.current = window.setTimeout(() => {
      if (!finalizedRef.current && phaseRef.current === "judging") {
        finalize(true);
      }
    }, DEADLINE_MS);
  }

  function fireJev(s: Scene) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), JEV_FETCH_TIMEOUT);
    fetch("/api/judge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildPayload(s)),
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((data: JudgeResult) => {
        jevResultRef.current = data;
        jevMsBrowserRef.current = performance.now() - t0Ref.current;
        jevDoneRef.current = true;
        setJevStatus(data.ok ? "landed" : "failed");
        setJevLandedMs(data.ok && data.jevMs ? data.jevMs : null);
        sfx.jev();
        if (playerAnsRef.current !== null && !finalizedRef.current) {
          finalize(false);
        }
      })
      .catch(() => {
        jevResultRef.current = { ok: false, code: "TIMEOUT" };
        jevMsBrowserRef.current = null;
        jevDoneRef.current = true;
        setJevStatus("failed");
        setJevLandedMs(null);
        if (playerAnsRef.current !== null && !finalizedRef.current) {
          finalize(false);
        }
      })
      .finally(() => window.clearTimeout(timer));
  }

  function answer(ans: Truth) {
    if (phaseRef.current !== "judging" || playerAnsRef.current !== null) return;
    const ms = performance.now() - t0Ref.current;
    playerMsRef.current = ms;
    playerAnsRef.current = ans;
    setPlayerAnswer(ans);
    setPlayerMs(ms);
    sfx.answer();
    if (jevDoneRef.current && !finalizedRef.current) finalize(false);
  }

  function finalize(timeout: boolean) {
    if (finalizedRef.current) return;
    finalizedRef.current = true;
    if (deadlineTimerRef.current !== null) {
      window.clearTimeout(deadlineTimerRef.current);
      deadlineTimerRef.current = null;
    }

    const s = sceneRef.current;
    const r = resRef.current;
    if (!s || !r) return;

    const ans = playerAnsRef.current;
    const playerCorrect = ans !== null && ans === r.truth;
    const jev = jevResultRef.current;
    const jevCorrect =
      jev && jev.ok
        ? s.kind === "noul"
          ? (jev.noul ?? 0) > 0.5 === r.hit
          : jev.choice === r.truth
        : null;
    const playerMsFinal = ans === null ? DEADLINE_MS : (playerMsRef.current ?? DEADLINE_MS);
    const jevMs = jevMsBrowserRef.current;
    const beat = playerCorrect && jevMs !== null && playerMsFinal < jevMs;
    const gap = jevMs !== null ? jevMs - playerMsFinal : null;
    const photo = beat && gap !== null && gap < PHOTO_MS;
    const blinked = jevCorrect === false;

    let base = 0;
    if (playerCorrect) base = beat ? (photo ? 15 : 10) : 4;
    if (beat && blinked) base += 5;

    const streakAfter = playerCorrect ? streakRef.current + 1 : 0;
    streakRef.current = streakAfter;
    const mult = Math.min(streakAfter, 10);
    let points = playerCorrect ? base * mult : 0;
    if (playerCorrect && s.chaos) points = Math.ceil(points * 1.5);

    const chipDelta = beat ? (blinked ? 2 : 1) : 0;
    const lifeDelta = playerCorrect ? 0 : -1;
    livesRef.current += lifeDelta;
    scoreRef.current += points;
    if (playerCorrect) {
      runBestStreakRef.current = Math.max(runBestStreakRef.current, streakAfter);
      if (beat) runDuelsRef.current += 1;
    }

    let headline = "CORRECT — BUT JEV WON THE RACE";
    let sub = gap !== null ? `Jev landed ${Math.round(-gap)} ms sooner.` : "Right call.";
    if (timeout && ans === null) {
      headline = "TOO SLOW";
      sub = "The clock ran out. Streak reset.";
    } else if (!playerCorrect) {
      headline = blinked ? "WRONG CALL — AND JEV MISSED TOO" : "THE JUDGE WINS";
      sub = blinked ? "Both of you got it wrong." : "Wrong call. Streak reset.";
    } else if (photo) {
      headline = "PHOTO FINISH";
      sub = `You beat Jev by ${Math.round(gap ?? 0)} ms.`;
    } else if (beat && blinked) {
      headline = "IT BLINKED";
      sub = "You were right. The machine was wrong.";
    } else if (beat) {
      headline = "YOU BEAT THE MACHINE";
      sub = `You out-judged Jev by ${Math.round(gap ?? 0)} ms.`;
    }

    let jevProbText: string | null = null;
    if (jev && jev.ok) {
      if (s.kind === "noul" && typeof jev.noul === "number") {
        const p = Math.round(jev.noul * 100);
        jevProbText =
          jev.noul > 0.5 ? `JEV SAID YES · ${p}%` : `JEV SAID NO · ${100 - p}%`;
      } else if (jev.choice) {
        jevProbText = `JEV PICKED ${jev.choice.toUpperCase()} · ${Math.round(
          (jev.confidence ?? 0) * 100
        )}%`;
      }
    } else if (jev && !jev.ok) {
      jevProbText = "JEV DID NOT ANSWER";
    }

    const v: VerdictData = {
      headline,
      sub,
      points,
      streakDelta: playerCorrect ? "up" : "reset",
      chipDelta,
      lifeDelta,
      playerMs: playerMsFinal,
      jevMs,
      playerCorrect,
      jevCorrect,
      jevProbText,
      photo,
      jevBlinked: blinked,
      timeout: timeout && ans === null,
    };
    verdictRef.current = v;

    updateStats((st) => {
      st.roundsPlayed += 1;
      st.playerTotal += 1;
      if (playerCorrect) st.playerCorrect += 1;
      if (jevCorrect !== null) {
        st.jevTotal += 1;
        if (jevCorrect) st.jevCorrect += 1;
      }
      if (beat) {
        st.playerBeats += 1;
        st.sumPlayerMs += playerMsFinal;
        st.sumJevMs += jevMs ?? 0;
      } else if (playerCorrect && jevCorrect && jevMs !== null) {
        st.jevBeats += 1;
        st.sumPlayerMs += playerMsFinal;
        st.sumJevMs += jevMs;
      }
      if (photo) st.photoFinishes += 1;
      st.chips += chipDelta;
      st.bestStreak = Math.max(st.bestStreak, streakAfter);
      st.bestScore = Math.max(st.bestScore, scoreRef.current);
    });

    setHud((h) => ({
      ...h,
      score: scoreRef.current,
      streak: streakAfter,
      lives: livesRef.current,
      chips: statsRef.current.chips,
    }));

    const totalT = r.hit
      ? Math.min((r.first?.t ?? 1) + 0.65, 2.6)
      : 1.7;
    setReveal({ startAt: performance.now(), totalT, events: r.events });
    setPhase("reveal");
  }

  function onRevealDone() {
    const v = verdictRef.current;
    if (!v) return;
    setVerdict(v);
    setPhase("verdict");
    if (v.photo) sfx.photo();
    else if (v.playerCorrect && v.points > 0 && v.jevMs !== null) sfx.win();
    else if (v.playerCorrect) sfx.tick();
    else sfx.lose();
    if (v.playerCorrect && streakRef.current > 0 && streakRef.current % 10 === 0) {
      sfx.streak(streakRef.current);
    }
  }

  function onFlash() {
    sfx.hit();
    if (!reducedMotionRef.current) {
      setShaking(true);
      window.setTimeout(() => setShaking(false), 450);
    }
  }

  function next() {
    if (livesRef.current <= 0) {
      const st = statsRef.current;
      const jevAcc =
        st.jevTotal > 0 ? st.jevCorrect / st.jevTotal : null;
      const playerAcc =
        st.playerTotal > 0 ? st.playerCorrect / st.playerTotal : null;
      setShare({
        bestStreak: runBestStreakRef.current,
        score: scoreRef.current,
        duels: runDuelsRef.current,
        jevAcc,
        playerAcc,
        url: typeof window !== "undefined" ? window.location.origin : "",
      });
      setPhase("gameover");
      sfx.gameover();
      return;
    }
    nextRound();
  }

  function toggleMute() {
    const m = !isMuted();
    setMuted(m);
    setMutedState(m);
    updateStats((s) => {
      s.muted = m;
    });
  }

  function toggleChaos() {
    if (
      chaosPendingRef.current ||
      statsRef.current.chips < 1 ||
      (phaseRef.current !== "judging" && phaseRef.current !== "intro" && phaseRef.current !== "verdict")
    ) {
      return;
    }
    chaosPendingRef.current = true;
    updateStats((s) => {
      s.chips -= 1;
    });
    setHud((h) => ({ ...h, chips: statsRef.current.chips }));
    sfx.chip();
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const p = phaseRef.current;
      if (p === "intro") {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          startRun();
        }
        return;
      }
      if (p === "judging") {
        const key = e.key.toLowerCase();
        if (sceneRef.current?.kind === "choice") {
          if (key === "a") answer("A");
          else if (key === "b") answer("B");
          else if (key === "c") answer("C");
          else if (key === "x") answer("none");
        } else {
          if (key === "y") answer("yes");
          else if (key === "n") answer("no");
        }
        return;
      }
      if (p === "verdict" || p === "gameover") {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (p === "verdict") next();
          else if (p === "gameover") startRun();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hudChips = hud.chips;
  const chaosActive = chaosPendingRef.current;
  const lives = hud.lives;
  const livesIcon = (i: number) => (i < lives ? "♥" : "♡");

  return (
    <div className="mx-auto w-full max-w-4xl">
      {keyConfigured === false && (
        <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
          Jev API key missing. Add <code className="font-mono">TYPESAFE_API_KEY</code>{" "}
          to the environment, then reload.
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="font-display text-xl font-bold tracking-tight text-white">
            RACE THE JUDGE
          </span>
          <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[10px] tracking-widest text-cyan-300 uppercase">
            vs Jev
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs text-slate-400">
          <span className="rounded-lg border border-slate-700/60 bg-slate-900/70 px-3 py-1.5">
            Best streak:{" "}
            <span className="font-bold text-amber-300">
              {Math.max(statsRef.current.bestStreak, runBestStreakRef.current)}
            </span>
          </span>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? "Unmute sounds" : "Mute sounds"}
            className="rounded-lg border border-slate-700/60 bg-slate-900/70 px-3 py-1.5 text-slate-300 transition-colors hover:border-slate-500 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
          >
            {muted ? "🔇" : "🔊"}
          </button>
        </div>
      </div>

      <div
        className={`relative overflow-hidden rounded-2xl border border-slate-700/60 bg-[#0b0e17] shadow-[0_0_60px_rgba(34,211,238,0.08)] ${
          shaking ? "animate-shake" : ""
        }`}
      >
        <div className="flex items-center justify-between gap-4 px-4 pt-3">
          <JevMeter
            status={jevStatus}
            landedMs={jevLandedMs}
            roundStart={phase === "judging" ? t0Ref.current : null}
          />
          <span className="shrink-0 font-mono text-[11px] tracking-widest text-slate-500 uppercase">
            lvl {hud.level}
          </span>
        </div>

        <div className="relative m-3">
          <Arena
            scene={scene}
            phase={phase}
            reveal={reveal}
            onRevealDone={onRevealDone}
            onFlash={onFlash}
          />
          {phase === "judging" && playerAnsRef.current === null && (
            <div
              key={roundKey}
              className="absolute inset-x-2 bottom-2 h-0.5 origin-left rounded-full bg-gradient-to-r from-cyan-400 to-rose-400"
              style={{
                animation: `deadline ${DEADLINE_MS}ms linear forwards`,
              }}
              aria-hidden
            />
          )}

          {phase === "intro" && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 rounded-xl bg-[#05060b]/88 p-6 text-center backdrop-blur-sm">
              <h1 className="font-display text-4xl font-bold tracking-tight text-white md:text-6xl">
                OUT-JUDGE AN{" "}
                <span className="bg-gradient-to-r from-cyan-300 to-cyan-500 bg-clip-text text-transparent">
                  AI
                </span>
              </h1>
              <p className="max-w-md text-sm leading-relaxed text-slate-400">
                You and Jev get the same scene at the same instant. Answer
                first, answer right. Jev decides in about 200&nbsp;ms. Do you?
              </p>
              <ul className="grid gap-2 text-left font-mono text-xs text-slate-300">
                <li>
                  <span className="text-emerald-400">01</span> Watch the frozen
                  frame. Will any balls collide?
                </li>
                <li>
                  <span className="text-emerald-400">02</span> Hit{" "}
                  <kbd className="rounded bg-slate-800 px-1.5 py-0.5">Y</kbd> or{" "}
                  <kbd className="rounded bg-slate-800 px-1.5 py-0.5">N</kbd>{" "}
                  before Jev lands.
                </li>
                <li>
                  <span className="text-emerald-400">03</span> Build streaks.
                  Spend chaos chips. Beat the machine.
                </li>
              </ul>
              <button
                type="button"
                onClick={startRun}
                disabled={keyConfigured === false}
                className="mt-2 rounded-xl bg-white px-10 py-4 font-display text-lg font-bold tracking-wide text-black transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Start the duel
              </button>
            </div>
          )}

          {phase === "verdict" && verdict && (
            <Verdict
              verdict={verdict}
              runOver={livesRef.current <= 0}
              onNext={next}
            />
          )}

          {phase === "gameover" && share && (
            <div className="absolute inset-0 z-10 flex flex-col items-center gap-5 overflow-y-auto rounded-xl bg-[#05060b]/94 p-6 backdrop-blur-sm">
              <h2 className="font-display text-3xl font-bold text-rose-400 md:text-4xl">
                RUN OVER
              </h2>
              <GameOverStats session={share} lifetime={statsRef.current} />
              <ShareCard data={share} />
              <button
                type="button"
                onClick={startRun}
                className="rounded-xl bg-white px-8 py-3 font-display text-base font-bold text-black transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none active:scale-95"
              >
                Play again
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-3">
          <div className="flex items-center gap-4 font-mono text-sm">
            <span className="text-slate-400">
              score{" "}
              <span className="font-bold text-white tabular-nums">
                {hud.score}
              </span>
            </span>
            <span
              className={
                hud.streak >= 5
                  ? "font-bold text-amber-300"
                  : "text-slate-400"
              }
              title="Streak"
            >
              🔥{" "}
              <span className="tabular-nums">
                {hud.streak}
                {hud.streak > 0 && (
                  <span className="text-xs opacity-70">×{Math.min(hud.streak, 10)}</span>
                )}
              </span>
            </span>
            <span
              className="font-mono text-sm text-rose-400"
              aria-label={`${lives} lives left`}
            >
              {livesIcon(0)} {livesIcon(1)} {livesIcon(2)}
            </span>
          </div>
          <button
            type="button"
            onClick={toggleChaos}
            disabled={
              hudChips < 1 || chaosActive || phase === "reveal" || phase === "gameover"
            }
            className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              chaosActive
                ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                : "border-slate-600 text-slate-300 hover:border-cyan-400 hover:text-cyan-200"
            }`}
            title="Spend 1 chip. Next round gets 2 decoy balls and 1.5x points."
          >
            {chaosActive ? "chaos armed" : `chaos +2 decoys · 1.5x`}{" "}
            <span className="text-cyan-300">◆{hudChips}</span>
          </button>
        </div>
      </div>

      {phase === "judging" && (
        <div className="mt-3 flex justify-center">
          {playerAnswer === null ? (
            <Controls scene={scene} onAnswer={answer} />
          ) : (
            <div className="font-mono text-sm text-slate-300">
              You answered{" "}
              <span className="font-bold text-white">{playerAnswer}</span> in{" "}
              <span className="font-bold text-cyan-300">
                {Math.round(playerMs ?? 0)} ms
              </span>{" "}
              — waiting for Jev…
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Controls({
  scene,
  onAnswer,
}: {
  scene: Scene | null;
  onAnswer: (a: Truth) => void;
}) {
  if (!scene) return null;
  if (scene.kind === "choice") {
    const opts: { id: Truth; label: string; sub: string; cls: string; key: string }[] =
      [];
    const colors: Record<string, string> = {
      A: "border-cyan-500/50 hover:border-cyan-300 text-cyan-200",
      B: "border-amber-500/50 hover:border-amber-300 text-amber-200",
      C: "border-purple-500/50 hover:border-purple-300 text-purple-200",
      none: "border-slate-600 hover:border-slate-400 text-slate-300",
    };
    for (const p of scene.pairs) {
      const a = scene.balls.find((b) => b.id === p.a);
      const b = scene.balls.find((b) => b.id === p.b);
      opts.push({
        id: p.id,
        label: `Pair ${p.id}`,
        sub: a && b ? `${a.colorName} · ${b.colorName}` : "",
        cls: colors[p.id] ?? colors.none,
        key: p.id.toLowerCase(),
      });
    }
    opts.push({
      id: "none",
      label: "None",
      sub: "no pair touches",
      cls: colors.none,
      key: "x",
    });
    return (
      <div className="grid w-full max-w-2xl grid-cols-2 gap-2 sm:grid-cols-4">
        {opts.map((o) => (
          <button
            key={o.id}
            type="button"
            onPointerDown={() => onAnswer(o.id)}
            className={`flex h-20 flex-col items-center justify-center rounded-xl border bg-slate-900/60 transition-transform active:scale-95 md:h-24 ${o.cls}`}
          >
            <span className="font-display text-lg font-bold md:text-xl">
              {o.label}
            </span>
            {o.sub && (
              <span className="font-mono text-[10px] opacity-70">{o.sub}</span>
            )}
            <kbd className="mt-0.5 rounded bg-slate-800 px-1.5 font-mono text-[10px] text-slate-400">
              {o.key}
            </kbd>
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="grid w-full max-w-2xl grid-cols-2 gap-3">
      <button
        type="button"
        onPointerDown={() => onAnswer("yes")}
        className="flex h-20 flex-col items-center justify-center rounded-xl border border-emerald-500/50 bg-emerald-500/10 text-emerald-300 transition-transform hover:border-emerald-300 active:scale-95 md:h-24"
      >
        <span className="font-display text-2xl font-bold md:text-3xl">
          YES — they hit
        </span>
        <kbd className="mt-1 rounded bg-emerald-900/60 px-2 py-0.5 font-mono text-[10px] text-emerald-200">
          Y
        </kbd>
      </button>
      <button
        type="button"
        onPointerDown={() => onAnswer("no")}
        className="flex h-20 flex-col items-center justify-center rounded-xl border border-rose-500/50 bg-rose-500/10 text-rose-300 transition-transform hover:border-rose-300 active:scale-95 md:h-24"
      >
        <span className="font-display text-2xl font-bold md:text-3xl">
          NO — clean miss
        </span>
        <kbd className="mt-1 rounded bg-rose-900/60 px-2 py-0.5 font-mono text-[10px] text-rose-200">
          N
        </kbd>
      </button>
    </div>
  );
}
