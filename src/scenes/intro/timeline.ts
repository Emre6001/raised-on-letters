export type Line = { id: string; scene: string; text: string; seconds: number };
export type Cue = Line & { start: number; end: number };
export type Plan = { cues: Cue[]; total: number };

/** One scene for each spoken line, with a short pause after it. */
export function schedule(lines: readonly Line[], gap: number): Plan {
  let at = 0;
  const cues = lines.map((line) => {
    const start = at;
    at += line.seconds + gap;
    return { ...line, start, end: at };
  });
  return { cues, total: at };
}

/** Seconds a frame counts for. A hidden page draws no frames, so its long gap hardly counts. */
export const frameTime = (ms: number) => Math.min(ms / 1000, 0.5);

/** What is on screen at a moment: which cue, how long it has run and how far along it is. */
export function cueAt(
  { cues }: Plan,
  t: number,
): { index: number; local: number; progress: number } {
  const found = cues.findIndex((c) => t < c.end);
  const index = found < 0 ? cues.length - 1 : found;
  const { start, end } = cues[index] as Cue;
  const local = Math.min(t, end) - start;
  return { index, local, progress: local / (end - start) };
}
