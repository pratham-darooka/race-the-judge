"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Arena, type RevealInfo } from "./Arena";
import { JevMeter, type JevStatus } from "./JevMeter";
import { Verdict } from "./Verdict";
import { GameOverStats, ShareCard, type ShareData } from "./ShareCard";
import { TraceStrip, type TraceEntry } from "./TraceStrip";
import {
  ChipIcon,
  FlameIcon,
  HeartBrokenIcon,
  HeartIcon,
  SpeakerOffIcon,
  SpeakerOnIcon,
} from "./icons";
import { buildPayload } from "@/lib/serialize";
import { generateScene, resolveScene } from "@/lib/sim";
import { isMuted, setMuted, sfx } from "@/lib/sound";
import { defaultStats, loadStats, saveStats } from "@/lib/stats";
import { rankFor } from "@/lib/ranks";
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
const VERDICT_AUTO_MS = 4200;
const WAGER_PAYOUT = 3;

interface Hud {
  score: number;
  streak: number;
  lives: number;
  level: number;
  chips: number;
  wager: number;
}

const EMPTY_HUD: Hud = {
  score: 0,
  streak: 0,
  lives: MAX_LIVES,
  level: 1,
  chips: 0,
  wager: 0,
};

interface Banner {
  text: string;
  kind: "rank" | "streak";
}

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
  const [flashAt, setFlashAt] = useState<number | null>(null);
  const [keyConfigured, setKeyConfigured] = useState<boolean | null>(null);
  const [muted, setMutedState] = useState(isMuted());
  const [shaking, setShaking] = useState(false);
  const [share, setShare] = useState<ShareData | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [trace, setTrace] = useState<TraceEntry[]>([]);
  const [lifetimeBest, setLifetimeBest] = useState(0);
  const [rankName, setRankName] = useState("Copper Reflex");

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
  const revealedRef = useRef(false);
  const deadlineTimerRef = useRef<number | null>(null);
  const autoTimerRef = useRef<number | null>(null);
  const heartbeatTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const chaosPendingRef = useRef(false);
  const wagerRef = useRef(0);
  const lastMachineRef = useRef(false);
  const rankRef = useRef("Copper Reflex");
  const scoreRef = useRef(0);
  const streakRef = useRef(0);
  const livesRef = useRef(MAX_LIVES);
  const roundRef = useRef(0);
  const runBestStreakRef = useRef(0);
  const runDuelsRef = useRef(0);
  const statsRef = useRef<RunStats>(defaultStats());
  const reducedMotionRef = useRef(false);
  const verdictRef = useRef<VerdictData | null>(null);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    reducedMotionRef.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const raf = requestAnimationFrame(() => {
      const saved = loadStats();
      statsRef.current = saved;
      setMuted(saved.muted);
      setMutedState(saved.muted);
      setLifetimeBest(saved.bestStreak);
      rankRef.current = rankFor(saved.playerBeats).name;
      setRankName(rankRef.current);
    });
    fetch("/api/judge")
      .then((r) => r.json())
      .then((d: { keyConfigured?: boolean }) =>
        setKeyConfigured(Boolean(d.keyConfigured))
      )
      .catch(() => setKeyConfigured(false));
    return () => {
      cancelAnimationFrame(raf);
      if (deadlineTimerRef.current !== null) {
        window.clearTimeout(deadlineTimerRef.current);
      }
      if (autoTimerRef.current !== null) {
        window.clearTimeout(autoTimerRef.current);
      }
      if (heartbeatTimerRef.current !== null) {
        window.clearInterval(heartbeatTimerRef.current);
      }
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  function updateStats(fn: (s: RunStats) => void) {
    const s = { ...statsRef.current };
    fn(s);
    statsRef.current = s;
    saveStats(s);
  }

  function showBanner(text: string, kind: Banner["kind"]) {
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    setBanner({ text, kind });
    bannerTimerRef.current = window.setTimeout(() => setBanner(null), 2400);
  }

  function stopHeartbeat() {
    if (heartbeatTimerRef.current !== null) {
      window.clearInterval(heartbeatTimerRef.current);
      heartbeatTimerRef.current = null;
    }
  }

  function startHeartbeat() {
    stopHeartbeat();
    heartbeatTimerRef.current = window.setInterval(() => sfx.heartbeat(), 900);
  }

  function clearAuto() {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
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
    wagerRef.current = 0;
    clearAuto();
    stopHeartbeat();
    setHud({ ...EMPTY_HUD, chips: statsRef.current.chips });
    setVerdict(null);
    setShare(null);
    setTrace([]);
    updateStats((s) => {
      s.runs += 1;
    });
    sfx.start();
    nextRound();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyConfigured]);

  function nextRound() {
    roundRef.current += 1;
    const level = 1 + Math.floor((roundRef.current - 1) / 3);
    const seed = (Date.now() ^ (roundRef.current * 2654435761)) >>> 0;
    const s = generateScene(level, chaosPendingRef.current, seed);
    if (s.chaos) chaosPendingRef.current = false;
    const r = resolveScene(s);
    sceneRef.current = s;
    resRef.current = r;

    lastMachineRef.current = livesRef.current === 1;
    if (lastMachineRef.current) startHeartbeat();

    t0Ref.current = performance.now();
    playerMsRef.current = null;
    playerAnsRef.current = null;
    jevDoneRef.current = false;
    jevResultRef.current = null;
    jevMsBrowserRef.current = null;
    finalizedRef.current = false;
    revealedRef.current = false;
    verdictRef.current = null;

    setScene(s);
    setPlayerAnswer(null);
    setPlayerMs(null);
    setVerdict(null);
    setReveal(null);
    setJevStatus("thinking");
    setJevLandedMs(null);
    setFlashAt(t0Ref.current);
    setRoundKey((k) => k + 1);
    setHud((h) => ({
      ...h,
      level,
      chips: statsRef.current.chips,
      wager: wagerRef.current,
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
    stopHeartbeat();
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
    const playerMsFinal =
      ans === null ? DEADLINE_MS : (playerMsRef.current ?? DEADLINE_MS);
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
    if (playerCorrect && lastMachineRef.current) points *= 2;

    let chipDelta = beat ? (blinked ? 2 : 1) : 0;
    const wager = wagerRef.current;
    if (wager > 0) {
      if (beat) {
        chipDelta += wager * WAGER_PAYOUT;
        sfx.wagerWin();
      } else {
        sfx.wagerLose();
      }
      wagerRef.current = 0;
    }
    const lifeDelta = playerCorrect ? 0 : -1;
    livesRef.current += lifeDelta;
    scoreRef.current += points;
    if (playerCorrect) {
      runBestStreakRef.current = Math.max(runBestStreakRef.current, streakAfter);
      if (beat) runDuelsRef.current += 1;
    }

    let headline = "CORRECT — BUT THE MACHINE WON THE RACE";
    let sub =
      gap !== null ? `The machine landed ${Math.round(-gap)} ms sooner.` : "Right call.";
    if (timeout && ans === null) {
      headline = "TOO SLOW";
      sub = "The clock ran out. Streak reset.";
    } else if (!playerCorrect) {
      headline = blinked ? "WRONG CALL — THE MACHINE MISSED TOO" : "THE MACHINE WINS";
      sub = blinked ? "Both of you got it wrong." : "Wrong call. Streak reset.";
    } else if (photo) {
      headline = "PHOTO FINISH";
      sub = `You beat the machine by ${Math.round(gap ?? 0)} ms.`;
    } else if (beat && blinked) {
      headline = "IT BLINKED";
      sub = "You were right. The machine was wrong.";
    } else if (beat) {
      headline = "YOU BEAT THE MACHINE";
      sub = `You out-judged it by ${Math.round(gap ?? 0)} ms.`;
    }

    let jevProbText: string | null = null;
    if (jev && jev.ok) {
      if (s.kind === "noul" && typeof jev.noul === "number") {
        const p = Math.round(jev.noul * 100);
        jevProbText =
          jev.noul > 0.5
            ? `THE MACHINE SAID YES · ${p}%`
            : `THE MACHINE SAID NO · ${100 - p}%`;
      } else if (jev.choice) {
        jevProbText = `THE MACHINE PICKED ${jev.choice.toUpperCase()} · ${Math.round(
          (jev.confidence ?? 0) * 100
        )}%`;
      }
    } else if (jev && !jev.ok) {
      jevProbText = "THE MACHINE DID NOT ANSWER";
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

    const newRank = rankFor(statsRef.current.playerBeats).name;
    if (newRank !== rankRef.current) {
      rankRef.current = newRank;
      setRankName(newRank);
      showBanner(`RANK UP — ${newRank.toUpperCase()}`, "rank");
      sfx.rank();
    }
    if (playerCorrect && streakAfter > 0 && streakAfter % 5 === 0) {
      showBanner(`STREAK ${streakAfter} — ×${mult}`, "streak");
      sfx.streak(streakAfter);
    }

    setHud((h) => ({
      ...h,
      score: scoreRef.current,
      streak: streakAfter,
      lives: livesRef.current,
      chips: statsRef.current.chips,
      wager: 0,
    }));

    const totalT = r.hit ? Math.min((r.first?.t ?? 1) + 0.65, 2.6) : 1.7;
    setReveal({ startAt: performance.now(), totalT, events: r.events });
    setTrace((prev) => {
      const next = [
        ...prev,
        {
          id: roundRef.current,
          playerMs: playerMsFinal,
          jevMs,
          correct: playerCorrect,
          timeout: timeout && ans === null,
        },
      ];
      return next.length > 60 ? next.slice(next.length - 60) : next;
    });
    setPhase("reveal");
  }

  function onRevealDone() {
    if (revealedRef.current) return;
    revealedRef.current = true;
    const v = verdictRef.current;
    if (!v) return;
    setVerdict(v);
    setPhase("verdict");
    if (v.photo) sfx.photo();
    else if (v.playerCorrect && v.points > 0 && v.jevMs !== null) sfx.win();
    else if (v.playerCorrect) sfx.tick();
    else sfx.lose();
    clearAuto();
    if (livesRef.current > 0) {
      autoTimerRef.current = window.setTimeout(() => {
        if (phaseRef.current === "verdict") next();
      }, VERDICT_AUTO_MS);
    }
  }

  function skipReveal() {
    if (phaseRef.current !== "reveal") return;
    onRevealDone();
  }

  function onFlash() {
    sfx.hit();
    if (!reducedMotionRef.current) {
      setShaking(true);
      window.setTimeout(() => setShaking(false), 450);
    }
  }

  function next() {
    clearAuto();
    if (livesRef.current <= 0) {
      const st = statsRef.current;
      const jevAcc = st.jevTotal > 0 ? st.jevCorrect / st.jevTotal : null;
      const playerAcc =
        st.playerTotal > 0 ? st.playerCorrect / st.playerTotal : null;
      setShare({
        bestStreak: runBestStreakRef.current,
        score: scoreRef.current,
        duels: runDuelsRef.current,
        jevAcc,
        playerAcc,
        rank: rankRef.current,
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
      (phaseRef.current !== "judging" &&
        phaseRef.current !== "intro" &&
        phaseRef.current !== "verdict")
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

  function armWager(amount: number) {
    if (
      phaseRef.current === "reveal" ||
      phaseRef.current === "gameover" ||
      wagerRef.current !== 0 ||
      statsRef.current.chips < amount
    ) {
      return;
    }
    wagerRef.current = amount;
    updateStats((s) => {
      s.chips -= amount;
    });
    setHud((h) => ({ ...h, chips: statsRef.current.chips, wager: amount }));
    sfx.bet();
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
      if (p === "reveal") {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          skipReveal();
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

  const lives = hud.lives;
  const livesIcon = (i: number) =>
    i < lives ? (
      <HeartIcon key={i} className="inline size-4 align-[-2px] text-rose-400" />
    ) : (
      <HeartBrokenIcon key={i} className="inline size-4 align-[-2px] text-rose-500/80" />
    );

  return (
    <div className="mx-auto w-full max-w-4xl">
      {keyConfigured === false && (
        <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
          API key missing. Add <code className="font-mono">TYPESAFE_API_KEY</code>{" "}
          to the environment, then reload.
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-arcade font-display text-xl font-bold tracking-tight">
            RACE THE JUDGE
          </span>
          <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[10px] tracking-widest text-cyan-300 uppercase">
            vs the machine
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs text-slate-400">
          <span
            className="rounded-lg border border-slate-700/60 bg-slate-900/70 px-3 py-1.5"
            title="Rank earned by duels won against the machine"
          >
            <span className="text-purple-300">{rankName}</span>
          </span>
          <span className="rounded-lg border border-slate-700/60 bg-slate-900/70 px-3 py-1.5">
            Best streak:{" "}
            <span className="font-bold text-amber-300">
              {Math.max(lifetimeBest, runBestStreakRef.current)}
            </span>
          </span>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? "Unmute sounds" : "Mute sounds"}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700/60 bg-slate-900/70 px-3 py-1.5 text-slate-300 transition-colors hover:border-slate-500 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
          >
            {muted ? (
              <SpeakerOffIcon className="size-3.5" />
            ) : (
              <SpeakerOnIcon className="size-3.5" />
            )}
            <span className="hidden sm:inline">{muted ? "muted" : "sound"}</span>
          </button>
        </div>
      </div>

      <div
        className={`relative overflow-hidden rounded-2xl border border-slate-700/60 bg-[#0b0e17] shadow-[0_0_60px_rgba(34,211,238,0.1)] ${
          shaking ? "animate-shake" : ""
        }`}
      >
        <span
          className="pointer-events-none absolute top-0 left-0 z-20 h-4 w-4 border-t-2 border-l-2 border-cyan-400/60 rounded-tl-lg"
          aria-hidden
        />
        <span
          className="pointer-events-none absolute top-0 right-0 z-20 h-4 w-4 border-t-2 border-r-2 border-cyan-400/60 rounded-tr-lg"
          aria-hidden
        />
        <span
          className="pointer-events-none absolute bottom-0 left-0 z-20 h-4 w-4 border-b-2 border-l-2 border-cyan-400/60 rounded-bl-lg"
          aria-hidden
        />
        <span
          className="pointer-events-none absolute right-0 bottom-0 z-20 h-4 w-4 border-r-2 border-b-2 border-cyan-400/60 rounded-br-lg"
          aria-hidden
        />

        <div className="flex items-center justify-between gap-4 px-4 pt-3">
          <JevMeter
            status={jevStatus}
            landedMs={jevLandedMs}
            roundStart={phase === "judging" ? t0Ref.current : null}
          />
          <span className="shrink-0 font-mono text-[11px] tracking-widest text-slate-500 uppercase">
            lvl <span className="text-slate-200">{hud.level}</span>
            {lastMachineRef.current && phase !== "gameover" && phase !== "intro" && (
              <span className="ml-2 text-rose-400">2× last machine</span>
            )}
          </span>
        </div>

        <div className="px-4 pb-1">
          <TraceStrip entries={trace} />
        </div>

        <div
          className="relative m-3"
          onPointerDown={() => {
            if (phaseRef.current === "reveal") skipReveal();
          }}
        >
          <Arena
            scene={scene}
            phase={phase}
            reveal={reveal}
            flashAt={flashAt}
            danger={lives === 1}
            streak={hud.streak}
            onRevealDone={onRevealDone}
            onFlash={onFlash}
          />
          <div className="scanlines pointer-events-none absolute inset-0 z-[5] rounded-xl opacity-50" aria-hidden />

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

          {banner && phase !== "gameover" && (
            <div className="animate-pop pointer-events-none absolute top-3 left-1/2 z-[15] -translate-x-1/2">
              <div
                className={`rounded-xl border px-4 py-2 font-mono text-sm font-bold tracking-wide backdrop-blur ${
                  banner.kind === "rank"
                    ? "border-purple-400/60 bg-purple-500/15 text-purple-200"
                    : "border-amber-400/60 bg-amber-500/15 text-amber-200"
                }`}
              >
                {banner.text}
              </div>
            </div>
          )}

          {phase === "intro" && (
            <div className="absolute inset-0 z-10 flex flex-col justify-center gap-5 overflow-y-auto rounded-xl bg-[#05060b]/92 p-6 backdrop-blur-sm md:p-10">
              <p className="font-mono text-[11px] tracking-[0.3em] text-cyan-400 uppercase">
                rec no. 001 — instrument ready
              </p>
              <h1 className="max-w-xl font-display text-4xl leading-none font-bold tracking-tight text-white md:text-6xl">
                OUT-JUDGE THE <span className="text-arcade">MACHINE</span>
              </h1>
              <p className="max-w-md text-sm leading-relaxed text-slate-400">
                Same frame. Same instant. First correct answer wins. The
                machine decides in about 200&nbsp;ms. So do you.
              </p>
              <ol className="max-w-md divide-y divide-slate-800 border-y border-slate-800 font-mono text-xs text-slate-300">
                <li className="flex items-start gap-3 py-3">
                  <span className="text-cyan-400">01</span>
                  <span>
                    The sweep freezes. Two balls. Or six. Do any touch within
                    three seconds?
                  </span>
                </li>
                <li className="flex items-start gap-3 py-3">
                  <span className="text-cyan-400">02</span>
                  <span>
                    Hit{" "}
                    <kbd className="rounded bg-slate-800 px-1.5 py-0.5">Y</kbd>{" "}
                    or{" "}
                    <kbd className="rounded bg-slate-800 px-1.5 py-0.5">N</kbd>{" "}
                    before the machine&apos;s spike lands.
                  </span>
                </li>
                <li className="flex items-start gap-3 py-3">
                  <span className="text-cyan-400">03</span>
                  <span>Your spike prints on the trace. Amber is you. Cyan is the machine.</span>
                </li>
              </ol>
              <div>
                <button
                  type="button"
                  onClick={startRun}
                  disabled={keyConfigured === false}
                  className="rounded-xl bg-white px-10 py-4 font-display text-lg font-bold tracking-wide text-black transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Start the trace
                </button>
              </div>
            </div>
          )}

          {phase === "verdict" && verdict && (
            <Verdict
              verdict={verdict}
              runOver={livesRef.current <= 0}
              onNext={next}
              onInteract={clearAuto}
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
              <span
                key={hud.score}
                className="animate-pop inline-block font-bold text-white tabular-nums"
              >
                {hud.score}
              </span>
            </span>
            <span
              className={
                hud.streak >= 5
                  ? "flex items-center gap-1 font-bold text-amber-300"
                  : "flex items-center gap-1 text-slate-400"
              }
              title="Streak"
            >
              <FlameIcon className="size-4" />
              <span className="tabular-nums">
                {hud.streak}
                {hud.streak > 0 && (
                  <span className="text-xs opacity-70">×{Math.min(hud.streak, 10)}</span>
                )}
              </span>
            </span>
            <span
              className="flex items-center gap-1 font-mono text-sm"
              aria-label={`${lives} lives left`}
            >
              {livesIcon(0)} {livesIcon(1)} {livesIcon(2)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              {[1, 2, 3].map((n) => {
                const armed = hud.wager === n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => armWager(n)}
                    disabled={
                      phase === "reveal" ||
                      phase === "gameover" ||
                      hud.wager !== 0 ||
                      hud.chips < n
                    }
                    className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                      armed
                        ? "border-amber-400 bg-amber-500/25 text-amber-200"
                        : "border-slate-600 text-slate-300 hover:border-amber-400 hover:text-amber-200"
                    }`}
                    title={`Bet ${n} chip${n > 1 ? "s" : ""}. Beat the machine next round to win ${n * WAGER_PAYOUT}.`}
                  >
                    {armed ? (
                      <>
                        <ChipIcon className="mr-1 inline size-3 align-[-2px]" />
                        BET {n} — armed
                      </>
                    ) : (
                      <>
                        <ChipIcon className="mr-1 inline size-3 align-[-2px]" />
                        bet {n} → {n * WAGER_PAYOUT}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={toggleChaos}
              disabled={
                hud.chips < 1 ||
                chaosPendingRef.current ||
                phase === "reveal" ||
                phase === "gameover"
              }
              className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                chaosPendingRef.current
                  ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                  : "border-slate-600 text-slate-300 hover:border-cyan-400 hover:text-cyan-200"
              }`}
              title="Spend 1 chip. Next round gets 2 decoy balls and 1.5x points."
            >
              {chaosPendingRef.current ? "chaos armed" : "chaos +2 decoys · 1.5x"}{" "}
              <span className="inline-flex items-center gap-0.5 text-cyan-300">
                <ChipIcon className="size-3" />
                {hud.chips}
              </span>
            </button>
          </div>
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
              — waiting for the machine…
            </div>
          )}
        </div>
      )}

      {phase === "reveal" && (
        <div className="mt-3 text-center font-mono text-xs text-slate-500">
          tap the trace or press space to skip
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
            className={`flex h-20 flex-col items-center justify-center rounded-xl border bg-slate-900/60 transition-transform hover:brightness-125 active:scale-95 md:h-24 ${o.cls}`}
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
        className="flex h-20 flex-col items-center justify-center rounded-xl border border-emerald-500/50 bg-emerald-500/10 text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.15)] transition-transform hover:border-emerald-300 hover:shadow-[0_0_32px_rgba(16,185,129,0.3)] active:scale-95 md:h-24"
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
        className="flex h-20 flex-col items-center justify-center rounded-xl border border-rose-500/50 bg-rose-500/10 text-rose-300 shadow-[0_0_24px_rgba(244,63,94,0.15)] transition-transform hover:border-rose-300 hover:shadow-[0_0_32px_rgba(244,63,94,0.3)] active:scale-95 md:h-24"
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
