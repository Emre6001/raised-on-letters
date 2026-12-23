import { syllables, type Vowel } from './syllables';

/**
 * Every sound is made here from noise and simple waves; there are no audio files.
 * Nothing plays before `unlock`, which must be called from a press.
 */

export type Voice = { pitch: number; speed: number };

const VOLUME = 0.8;
const QUIET = 0.0008;
/** Five notes that sound fine in any order, over two octaves. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
/** The two bands of sound that make each vowel recognisable. */
const FORMANTS: Record<Vowel, [number, number]> = {
  a: [820, 1250],
  e: [520, 1850],
  i: [320, 2300],
  o: [500, 880],
  u: [340, 780],
};

type Out = { ctx: AudioContext; master: GainNode; hiss: AudioBuffer };
let out: Out | null = null;
let muted = false;

function build(): Out {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = muted ? 0 : VOLUME;
  master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  const hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });
  return { ctx, master, hiss };
}

const soon = () => (out ? out.ctx.currentTime + 0.01 : 0);

function fade(o: Out, at: number, length: number, volume: number, attack: number) {
  const gain = o.ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + attack);
  gain.gain.exponentialRampToValueAtTime(QUIET, at + length);
  return gain;
}

function noise(at: number, length: number, from: number, to: number, volume: number, narrow = 1) {
  if (!out) return;
  const source = out.ctx.createBufferSource();
  source.buffer = out.hiss;
  const band = out.ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = narrow;
  band.frequency.setValueAtTime(from, at);
  band.frequency.exponentialRampToValueAtTime(to, at + length);
  source
    .connect(band)
    .connect(fade(out, at, length, volume, 0.004))
    .connect(out.master);
  source.start(at, Math.random());
  source.stop(at + length + 0.02);
}

function tone(
  at: number,
  length: number,
  from: number,
  to: number,
  volume: number,
  type: OscillatorType = 'sine',
) {
  if (!out) return;
  const wave = out.ctx.createOscillator();
  wave.type = type;
  wave.frequency.setValueAtTime(from, at);
  wave.frequency.exponentialRampToValueAtTime(to, at + length);
  wave.connect(fade(out, at, length, volume, 0.008)).connect(out.master);
  wave.start(at);
  wave.stop(at + length + 0.02);
}

/** One sung vowel: a buzzing wave through two filters. */
function sing(at: number, length: number, vowel: Vowel, pitch: number, nasal: boolean) {
  if (!out) return;
  const { ctx, master } = out;
  const wave = ctx.createOscillator();
  wave.type = 'sawtooth';
  wave.frequency.setValueAtTime(pitch * 1.08, at);
  wave.frequency.linearRampToValueAtTime(pitch * 0.92, at + length);
  const envelope = ctx.createGain();
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(1, at + 0.018);
  envelope.gain.setValueAtTime(1, at + length * 0.6);
  envelope.gain.linearRampToValueAtTime(0, at + length);
  FORMANTS[vowel].forEach((frequency, i) => {
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 7;
    band.frequency.setValueAtTime(nasal ? frequency * 0.6 : frequency, at);
    band.frequency.linearRampToValueAtTime(frequency, at + 0.05);
    const level = ctx.createGain();
    level.gain.value = i ? 0.5 : 0.85;
    wave.connect(band).connect(level).connect(envelope);
  });
  envelope.connect(master);
  wave.start(at);
  wave.stop(at + length + 0.02);
}

export const sound = {
  /** Call from a press or key: browsers keep pages silent until then. */
  unlock() {
    try {
      out ??= build();
      void out.ctx.resume();
    } catch {
      // No audio on this device: the game shows everything it says.
    }
  },
  mute(on: boolean) {
    muted = on;
    out?.master.gain.setTargetAtTime(on ? 0 : VOLUME, out.ctx.currentTime, 0.02);
  },

  rip(volume = 0.5) {
    for (let i = 0; i < 5; i++)
      noise(
        soon() + i * 0.022,
        0.05,
        1700 + i * 500,
        3600,
        volume * (0.6 + Math.random() * 0.5),
        0.8,
      );
  },
  /** Each step is higher than the last, so a long meal climbs. */
  gulp(step: number) {
    const at = soon();
    const f = 230 * 2 ** ((SCALE[Math.min(step, SCALE.length - 1)] ?? 0) / 12);
    tone(at, 0.13, f * 1.5, f, 0.34);
    tone(at + 0.05, 0.1, f * 0.7, f * 1.05, 0.16, 'triangle');
  },
  /** One drop of water. */
  drip: () => tone(soon(), 0.09, 720 + Math.random() * 260, 1500, 0.12),
  /** An old door. */
  creak: () => tone(soon(), 0.5, 210, 290, 0.07, 'sawtooth'),
  /** A recording, ready to play later. Null when it cannot be loaded. */
  async record(url: string): Promise<AudioBuffer | null> {
    try {
      const file = await fetch(url);
      return file.ok && out ? await out.ctx.decodeAudioData(await file.arrayBuffer()) : null;
    } catch {
      return null;
    }
  },
  /** Plays a recording and returns how to stop it. */
  play(recording: AudioBuffer): () => void {
    if (!out) return () => {};
    const source = out.ctx.createBufferSource();
    source.buffer = recording;
    source.connect(out.master);
    source.start();
    return () => source.stop();
  },
  crumb: () => noise(soon(), 0.035, 2600, 1900, 0.16, 3),
  thud: () => tone(soon(), 0.16, 120, 55, 0.6),
  paper: () => noise(soon(), 0.25, 900, 2400, 0.2),
  slide: () => noise(soon(), 0.7, 500, 1700, 0.2),
  snip: () => noise(soon(), 0.06, 2600 + Math.random() * 1200, 1300, 0.3, 1.5),
  cut: () => noise(soon(), 0.3, 1800, 500, 0.35),
  crack: () => tone(soon(), 0.09, 900, 300, 0.25, 'square'),
  spit: () => tone(soon(), 0.12, 180, 420, 0.25),
  glance: () => tone(soon(), 0.12, 500, 620, 0.12),
  swallow: () => noise(soon(), 0.5, 1600, 350, 0.35),
  choke() {
    noise(soon(), 0.12, 500, 240, 0.6);
    tone(soon(), 0.12, 170, 90, 0.4, 'square');
  },
  yawn() {
    if (!out) return;
    const { ctx, master } = out;
    const at = soon();
    const wave = ctx.createOscillator();
    wave.type = 'sawtooth';
    wave.frequency.setValueAtTime(135, at);
    wave.frequency.linearRampToValueAtTime(205, at + 0.3);
    wave.frequency.exponentialRampToValueAtTime(78, at + 1.15);
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(1, at + 0.2);
    envelope.gain.linearRampToValueAtTime(0, at + 1.2);
    for (const [from, to] of [
      [820, 360],
      [1250, 760],
    ] as const) {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = 6;
      band.frequency.setValueAtTime(from, at + 0.3);
      band.frequency.linearRampToValueAtTime(to, at + 1.1);
      wave.connect(band).connect(envelope);
    }
    envelope.connect(master);
    wave.start(at);
    wave.stop(at + 1.25);
    noise(at + 0.5, 0.7, 1500, 500, 0.06);
  },
  snore() {
    noise(soon(), 0.6, 260, 420, 0.22, 2);
    noise(soon() + 0.85, 0.5, 900, 500, 0.05);
  },
  /** The first notes of a rising chord: one more for each letter it finishes. */
  tune(notes: number) {
    [0, 4, 7, 12].slice(0, notes).forEach((step, i) => {
      const f = 392 * 2 ** (step / 12);
      tone(soon() + i * 0.17, 0.9, f, f, 0.16, 'triangle');
    });
  },

  /** Speaks, calls `mouth` as it opens and closes, and returns how long it takes in ms. */
  speak(text: string, voice: Voice, mouth?: (open: boolean) => void): number {
    const start = soon();
    let at = 0;
    let step = 0;
    for (const word of text.split(/\s+/)) {
      for (const { vowel, consonants } of syllables(word)) {
        const t = start + at;
        if (/[sfhxz]/.test(consonants)) noise(t, 0.07, 5200, 4200, 0.12, 1.2);
        if (/[tkpcqdgb]/.test(consonants)) noise(t + 0.02, 0.028, 2400, 1500, 0.3);
        if (consonants) at += 0.045;
        const length = (0.115 + Math.random() * 0.035) / voice.speed;
        const pitch = voice.pitch * (1 + 0.16 * Math.sin(step * 1.9) + Math.random() * 0.07);
        sing(start + at, length, vowel, pitch, /[mnlrw]/.test(consonants));
        if (mouth) {
          setTimeout(() => mouth(true), at * 1000);
          setTimeout(() => mouth(false), (at + length * 0.65) * 1000);
        }
        at += length * 0.92;
        step++;
      }
      at += 0.09;
    }
    return at * 1000;
  },
};
