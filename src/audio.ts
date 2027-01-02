// Tiny synthesized sound effects. No audio files. Sound starts only after the
// first touch, as browsers require.

let ac: AudioContext | null = null;

/** Call from a touch or click handler. */
export function unlockAudio(): void {
  try {
    if (!ac) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) ac = new Ctor();
    } else if (ac.state === 'suspended') {
      void ac.resume();
    }
  } catch {
    ac = null; // the game plays fine without sound
  }
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', delay = 0, vol = 0.1, slideTo = 0): void {
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator(), gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** A short burst of filtered noise, for crunches. */
function noise(dur: number, vol: number, cutoff: number, delay = 0): void {
  if (!ac) return;
  const n = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = ac.createGain();
  src.buffer = buf;
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(ac.currentTime + delay);
}

const notes = (list: number[], gap: number, dur: number, type: OscillatorType = 'triangle', vol = 0.1): void =>
  list.forEach((f, i) => tone(f, dur, type, i * gap, vol));

const SFX: Record<string, () => void> = {
  tap: () => tone(520, 0.05, 'triangle', 0, 0.06),
  place: () => tone(300, 0.1, 'triangle', 0, 0.1, 420),
  animal: () => notes([440, 660], 0.07, 0.1),
  feed: () => notes([392, 494], 0.06, 0.08),
  scoop: () => tone(700, 0.09, 'sine', 0, 0.08, 1100),
  crack: () => {
    noise(0.12, 0.25, 1800);
    tone(140, 0.12, 'triangle', 0, 0.12, 80);
  },
  smash: () => {
    noise(0.35, 0.4, 1200);
    noise(0.2, 0.2, 3000, 0.05);
    tone(110, 0.3, 'sine', 0, 0.2, 45);
  },
  error: () => tone(160, 0.16, 'square', 0, 0.05),
  wow: () => notes([784, 1047], 0.08, 0.14, 'sine', 0.08),
  treat: () => notes([659, 880], 0.07, 0.12, 'triangle', 0.07),
  fun: () => notes([523, 659, 784, 659, 1047], 0.07, 0.11, 'triangle', 0.07),
  goal: () => notes([523, 659, 784, 1047], 0.09, 0.18),
  unlock: () => notes([523, 659, 784, 1047, 1319], 0.08, 0.2, 'triangle', 0.11),
  sticker: () => notes([880, 1175, 1568], 0.07, 0.16, 'sine', 0.08),
  baby: () => notes([659, 784, 659, 988], 0.11, 0.16, 'sine', 0.09),
  rare: () => notes([784, 988, 1175, 1568, 1976], 0.09, 0.22, 'sine', 0.1),
  egg: () => notes([523, 659], 0.09, 0.12, 'sine', 0.08),
  care: () => notes([880, 1047], 0.07, 0.12, 'sine', 0.08),
  release: () => notes([523, 659, 784, 1047, 1319], 0.1, 0.24, 'sine', 0.09),
  sick: () => tone(330, 0.35, 'sine', 0, 0.09, 220),
  dead: () => notes([294, 247, 196], 0.2, 0.3, 'sine', 0.08),
  vet: () => notes([587, 740], 0.08, 0.1),
  heal: () => notes([523, 784, 1047], 0.1, 0.2, 'sine', 0.09),
  monkey: () => notes([880, 660, 880, 660], 0.08, 0.08, 'square', 0.04),
  catch: () => notes([660, 880, 1320], 0.07, 0.14),
  water: () => tone(500, 0.16, 'sine', 0, 0.08, 900),
  wash: () => notes([988, 1319, 1568], 0.06, 0.1, 'sine', 0.07),
  rub: () => tone(1200, 0.04, 'sine', 0, 0.04, 1500),
  heat: () => tone(300, 0.5, 'sine', 0, 0.05, 520),
  rain: () => tone(900, 0.5, 'sine', 0, 0.05, 300),
  trip: () => notes([392, 392, 523], 0.12, 0.14, 'square', 0.04),
};

export function play(name: string, muted: boolean): void {
  if (muted || !ac || ac.state !== 'running') return;
  SFX[name]?.();
}
