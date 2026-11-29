let ctx: AudioContext | null = null;
let muted = false;

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
}

function ensure(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(
  freq: number,
  dur: number,
  opts: {
    type?: OscillatorType;
    gain?: number;
    delay?: number;
    slideTo?: number;
  } = {}
): void {
  const c = ensure();
  if (!c || muted) return;
  const { type = "sine", gain = 0.08, delay = 0, slideTo } = opts;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur: number, gain: number, delay = 0): void {
  const c = ensure();
  if (!c || muted) return;
  const t0 = c.currentTime + delay;
  const length = Math.max(1, Math.floor(c.sampleRate * dur));
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const src = c.createBufferSource();
  src.buffer = buffer;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  src.connect(filter).connect(g).connect(c.destination);
  src.start(t0);
}

export const sfx = {
  start(): void {
    tone(440, 0.09, { type: "triangle", gain: 0.07 });
    tone(660, 0.12, { type: "triangle", gain: 0.07, delay: 0.08 });
    tone(880, 0.16, { type: "triangle", gain: 0.07, delay: 0.16 });
  },
  tick(): void {
    tone(1200, 0.03, { type: "square", gain: 0.025 });
  },
  answer(): void {
    tone(520, 0.05, { type: "triangle", gain: 0.07 });
  },
  jev(): void {
    tone(190, 0.07, { type: "sawtooth", gain: 0.05, slideTo: 120 });
    noise(0.05, 0.03);
  },
  hit(): void {
    noise(0.16, 0.16);
    tone(90, 0.18, { type: "sine", gain: 0.16, slideTo: 45 });
  },
  win(): void {
    tone(523, 0.09, { type: "square", gain: 0.05 });
    tone(659, 0.09, { type: "square", gain: 0.05, delay: 0.07 });
    tone(784, 0.14, { type: "square", gain: 0.05, delay: 0.14 });
  },
  lose(): void {
    tone(220, 0.22, { type: "sawtooth", gain: 0.06, slideTo: 110 });
  },
  photo(): void {
    tone(880, 0.06, { type: "square", gain: 0.05 });
    tone(1175, 0.06, { type: "square", gain: 0.05, delay: 0.05 });
    tone(1568, 0.1, { type: "square", gain: 0.05, delay: 0.1 });
  },
  streak(mult: number): void {
    const base = 600 + Math.min(mult, 8) * 60;
    for (let i = 0; i < 3; i++) {
      tone(base * Math.pow(1.2, i), 0.07, {
        type: "triangle",
        gain: 0.06,
        delay: i * 0.05,
      });
    }
  },
  chip(): void {
    tone(1568, 0.08, { type: "square", gain: 0.04 });
    tone(2093, 0.12, { type: "square", gain: 0.04, delay: 0.06 });
  },
  gameover(): void {
    tone(392, 0.12, { type: "triangle", gain: 0.06 });
    tone(330, 0.12, { type: "triangle", gain: 0.06, delay: 0.12 });
    tone(262, 0.3, { type: "triangle", gain: 0.06, delay: 0.24 });
  },
  rank(): void {
    tone(523, 0.08, { type: "triangle", gain: 0.06 });
    tone(659, 0.08, { type: "triangle", gain: 0.06, delay: 0.06 });
    tone(784, 0.08, { type: "triangle", gain: 0.06, delay: 0.12 });
    tone(1046, 0.2, { type: "triangle", gain: 0.07, delay: 0.18 });
  },
  bet(): void {
    tone(330, 0.05, { type: "square", gain: 0.04 });
    tone(440, 0.07, { type: "square", gain: 0.04, delay: 0.06 });
  },
  wagerWin(): void {
    noise(0.08, 0.06);
    tone(880, 0.09, { type: "square", gain: 0.05 });
    tone(1175, 0.09, { type: "square", gain: 0.05, delay: 0.07 });
    tone(1568, 0.16, { type: "square", gain: 0.05, delay: 0.14 });
  },
  wagerLose(): void {
    tone(300, 0.15, { type: "sawtooth", gain: 0.06, slideTo: 150 });
    tone(150, 0.25, { type: "sawtooth", gain: 0.06, delay: 0.12, slideTo: 80 });
  },
  heartbeat(): void {
    tone(70, 0.09, { type: "sine", gain: 0.14 });
    tone(60, 0.09, { type: "sine", gain: 0.12, delay: 0.15 });
  },
};
