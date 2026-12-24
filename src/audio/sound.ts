import { drawer, ember, mark, pair, sack, ticks, tray, twine } from './customs';
import { bell, board, leaf, scale } from './market';
import { BEAT, BEATS, bar } from './music';
import { creak, grip, haul, knock } from './rope';
import { syllables, type Vowel } from './syllables';

/**
 * Every sound is made here from noise and simple waves. Only the narrator is a recording.
 * Nothing plays before `unlock`, which must be called from a press.
 */

export type Voice = { pitch: number; speed: number };

/** Three switches: whoever speaks, everything that happens, and the music. */
export const CHANNELS = ['voices', 'effects', 'music'] as const;
export type Channel = (typeof CHANNELS)[number];
export type Switches = Record<Channel, boolean>;

const VOLUME: Record<Channel, number> = { voices: 0.8, effects: 0.8, music: 0.2 };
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

type Out = {
  ctx: AudioContext;
  channels: Record<Channel, GainNode>;
  /** The music goes through here, so that it can step back when someone speaks. */
  behind: GainNode;
  hiss: AudioBuffer;
};
let out: Out | null = null;
const on: Switches = { voices: true, effects: true, music: true };
const levelOf = (c: Channel) => (on[c] ? VOLUME[c] : 0);

function build(): Out {
  const ctx = new AudioContext();
  const end = ctx.createDynamicsCompressor();
  end.connect(ctx.destination);
  const channel = (c: Channel) => {
    const gain = ctx.createGain();
    gain.gain.value = levelOf(c);
    gain.connect(end);
    return gain;
  };
  const channels = {
    voices: channel('voices'),
    effects: channel('effects'),
    music: channel('music'),
  };
  const behind = ctx.createGain();
  // Takes the edge off, like felt on a piano hammer
  const soft = ctx.createBiquadFilter();
  soft.frequency.value = 1500;
  behind.connect(soft).connect(channels.music);
  const hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });
  setInterval(playMusic, 400);
  return { ctx, channels, behind, hiss };
}

const soon = () => (out ? out.ctx.currentTime + 0.01 : 0);

function fade(ctx: AudioContext, at: number, length: number, volume: number, attack: number) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + attack);
  gain.gain.exponentialRampToValueAtTime(QUIET, at + length);
  return gain;
}

let night = 1;
let nextBar = 0;
let nextAt = 0;

/** Keeps the next bars waiting on the audio clock, which stands still while the page is hidden. */
function playMusic() {
  if (!out || !on.music) return;
  const { ctx, behind } = out;
  // After a pause it goes on from now, not from where it would have been
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.3;
  while (nextAt < ctx.currentTime + 1.2) {
    for (const { beat, note, melody } of bar(nextBar, night)) {
      const f = 440 * 2 ** ((note - 69) / 12);
      const at = nextAt + beat * BEAT;
      pluck(ctx, behind, at, f, melody ? 0.2 : 0.13);
    }
    nextBar++;
    nextAt += BEATS * BEAT;
  }
}

/** One soft note with a little of the note an octave above it. */
function pluck(ctx: AudioContext, to: GainNode, at: number, f: number, volume: number) {
  const length = 2.6;
  const gain = fade(ctx, at, length, volume, 0.03);
  gain.connect(to);
  for (const [times, share] of [
    [1, 1],
    [2, 0.22],
  ] as const) {
    const wave = ctx.createOscillator();
    wave.frequency.value = f * times;
    const part = ctx.createGain();
    part.gain.value = share;
    wave.connect(part).connect(gain);
    wave.start(at);
    wave.stop(at + length);
  }
}

let quietUntil = 0;
/** The music steps back while someone speaks. */
function stepBack(seconds: number) {
  if (!out || !on.voices) return;
  const { gain } = out.behind;
  const now = out.ctx.currentTime;
  quietUntil = Math.max(quietUntil, now + seconds);
  gain.cancelScheduledValues(now);
  gain.setTargetAtTime(0.4, now, 0.1);
  gain.setTargetAtTime(1, quietUntil, 0.5);
}

function noise(
  at: number,
  length: number,
  from: number,
  to: number,
  volume: number,
  narrow = 1,
  channel: Channel = 'effects',
) {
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
    .connect(fade(out.ctx, at, length, volume, 0.004))
    .connect(out.channels[channel]);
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
  wave.connect(fade(out.ctx, at, length, volume, 0.008)).connect(out.channels.effects);
  wave.start(at);
  wave.stop(at + length + 0.02);
}

/** A sound that is worked out sample by sample. It is a little different every time. */
function play(make: (rate: number, seed: number) => Float32Array, volume: number) {
  if (!out || !on.effects) return;
  const { ctx, channels } = out;
  const wave = make(ctx.sampleRate, ++played);
  const buffer = ctx.createBuffer(1, wave.length, ctx.sampleRate);
  buffer.getChannelData(0).set(wave);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(channels.effects);
  source.start(soon());
}
let played = 0;

/** One sung vowel: a buzzing wave through two filters. */
function sing(at: number, length: number, vowel: Vowel, pitch: number, nasal: boolean) {
  if (!out) return;
  const { ctx, channels } = out;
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
  envelope.connect(channels.voices);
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
  turn(channel: Channel, heard: boolean) {
    on[channel] = heard;
    out?.channels[channel].gain.setTargetAtTime(levelOf(channel), out.ctx.currentTime, 0.05);
  },
  /** The tune has more notes every night. */
  night(n: number) {
    night = n;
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
  splash() {
    noise(soon(), 0.35, 1500, 420, 0.3);
    tone(soon() + 0.12, 0.09, 520, 1200, 0.08);
  },
  /** A hand takes hold of a rope. */
  grip: () => play(grip, 0.17),
  /** A rope pulled tight. The thicker it is, the lower it creaks. */
  strain: (thick: number) => play((rate, seed) => creak(rate, thick, seed), 0.34),
  /** A word pulled out of the water on its rope. */
  haul() {
    play(haul, 0.16);
    for (const late of [0.16, 0.31, 0.43]) tone(soon() + late, 0.08, 640 + late * 500, 1300, 0.05);
  },
  /** A word lands in its place, wood on wood. */
  knock: () => play(knock, 0.4),
  /** A word is set down on a shelf of the market. */
  board: () => play(board, 0.4),
  /** A slip of paper is picked up. */
  leaf: () => play(leaf, 0.2),
  /** A scale settles. The more it leans, the lower it rings. */
  scale: (lean: number) => play((rate) => scale(rate, lean), 0.16),
  /** A word of the old letter is found. */
  bell: () => play(bell, 0.24),
  /** An envelope falls into a wooden tray. */
  tray: () => play(tray, 0.36),
  /** A sack of mail is set down. */
  sack: () => play(sack, 0.5),
  /** A rubber stamp comes down. */
  mark: () => play(mark, 0.4),
  /** A pen ticks its way down a list. */
  ticks: () => play(ticks, 0.22),
  /** Two sheets are laid on each other. */
  pair: () => play(pair, 0.24),
  /** String is pulled tight and knotted. */
  twine: () => play(twine, 0.26),
  /** A wooden drawer opens. */
  drawer: () => play(drawer, 0.34),
  /** Paper catches fire. */
  ember: () => play(ember, 0.3),
  snap() {
    noise(soon(), 0.05, 3200, 1200, 0.4);
    tone(soon(), 0.14, 420, 90, 0.2, 'triangle');
  },
  /** Wind, once. `strength` goes from 0 to 1. */
  gust: (strength: number) => noise(soon(), 1.5, 260, 420 + strength * 500, 0.05 + strength * 0.3),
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
    source.connect(out.channels.voices);
    source.start();
    stepBack(recording.duration);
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
    const { ctx, channels } = out;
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
    envelope.connect(channels.voices);
    wave.start(at);
    wave.stop(at + 1.25);
    noise(at + 0.5, 0.7, 1500, 500, 0.06, 1, 'voices');
  },
  snore() {
    noise(soon(), 0.6, 260, 420, 0.22, 2, 'voices');
    noise(soon() + 0.85, 0.5, 900, 500, 0.05, 1, 'voices');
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
        if (/[sfhxz]/.test(consonants)) noise(t, 0.07, 5200, 4200, 0.12, 1.2, 'voices');
        if (/[tkpcqdgb]/.test(consonants)) noise(t + 0.02, 0.028, 2400, 1500, 0.3, 1, 'voices');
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
    stepBack(at);
    return at * 1000;
  },
};
