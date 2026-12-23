import content from '../../../content/intro.json';
import { sound } from '../../audio/sound';
import { isCalm, wait } from '../../ui/motion';
import type { Room } from '../../ui/room';
import { H, paintIntro, W } from './pictures';
import { cueAt, frameTime, schedule } from './timeline';

const FPS = 12;
/** With less motion each scene is one still picture, taken when it has happened. */
const STILL = 0.62;

type Effect = 'paper' | 'thud' | 'drip' | 'creak' | 'crumb' | 'glance' | 'slide';
/** Sounds of a scene: seconds after it starts. */
const EFFECTS: Record<string, [number, Effect][]> = {
  office: [
    [0.9, 'paper'],
    [1.9, 'paper'],
    [2.9, 'paper'],
  ],
  pile: Array.from({ length: 7 }, (_, i) => [0.5 + i * 0.86, i % 3 ? 'paper' : 'thud']),
  rain: Array.from({ length: 6 }, (_, i) => [0.3 + i * 0.4, 'drip']),
  eye: [
    [0.6, 'thud'],
    [1.2, 'thud'],
    [1.7, 'glance'],
  ],
  hungry: [
    [0.3, 'slide'],
    ...Array.from({ length: 6 }, (_, i): [number, Effect] => [3.7 + i * 0.45, 'crumb']),
  ],
  clerk: [
    [0.6, 'creak'],
    [5, 'thud'],
  ],
};

/**
 * The first screen and the story behind it. The player starts it, because browsers keep pages
 * silent until then. Resolves when the story is over or skipped.
 */
export async function playIntro(room: Room, title: (host: HTMLElement) => Promise<void>) {
  const plan = schedule(content.lines, content.gap);
  const intro = document.createElement('div');
  intro.className = 'intro';
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.setAttribute('aria-hidden', 'true');
  intro.append(canvas);
  room.root.append(intro);
  // The letters and the sign in the pictures need the font
  const fonts = ['30px Alegreya', 'bold 30px Alegreya'].map((f) => document.fonts.load(f));
  await Promise.all(fonts).catch(() => {});
  const scenes = paintIntro();
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;

  let playing = false;
  let time = 0;
  let last = performance.now();
  let frame = -1;
  let shown = -1;
  let request = 0;
  let stopVoice = () => {};
  let effects: [number, Effect][] = [];
  let recordings: (Promise<AudioBuffer | null> | undefined)[] = [];
  let finish = () => {};
  const over = new Promise<void>((done) => {
    finish = done;
  });

  const caption = document.createElement('p');
  caption.className = 'caption';
  caption.setAttribute('aria-live', 'polite');

  const show = (index: number) => {
    const cue = plan.cues[index];
    if (!cue) return;
    shown = index;
    intro.dataset.scene = cue.scene;
    caption.textContent = cue.text;
    effects = [...(EFFECTS[cue.scene] ?? [])];
    stopVoice();
    stopVoice = () => {};
    void recordings[index]?.then((r) => {
      if (r && playing && shown === index) stopVoice = sound.play(r);
    });
  };

  const tick = (now: number) => {
    // A hidden page stops here, so the story waits for the player
    const passed = frameTime(now - last);
    last = now;
    time += passed;
    const { index, local, progress } = playing
      ? cueAt(plan, time)
      : { index: 0, local: time, progress: 0 };
    if (playing) {
      if (index !== shown) show(index);
      while (effects[0] && effects[0][0] <= local)
        sound[(effects.shift() as [number, Effect])[1]]();
      if (time >= plan.total) {
        finish();
        return;
      }
    }
    const step = isCalm() ? index * 1000 : Math.floor(time * FPS);
    if (step !== frame) {
      frame = step;
      const scene = scenes[plan.cues[index]?.scene ?? ''];
      if (isCalm()) scene?.(g, playing ? STILL : 0, 1);
      else scene?.(g, progress, local);
    }
    request = requestAnimationFrame(tick);
  };
  request = requestAnimationFrame(tick);

  await title(intro);
  sound.unlock();
  recordings = plan.cues.map(({ id }) =>
    sound.record(`${import.meta.env.BASE_URL}voice/${id}.mp3`),
  );
  // The first line needs its recording, but nobody waits long for it
  await Promise.race([recordings[0], wait(1500)]);

  const skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'skip';
  skip.textContent = content.skip;
  skip.addEventListener('click', () => finish());
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) finish();
  };
  addEventListener('keydown', onKey);
  intro.append(caption, skip);
  room.offerFocus(skip);
  time = 0;
  frame = -1;
  playing = true;

  await over;
  playing = false;
  cancelAnimationFrame(request);
  removeEventListener('keydown', onKey);
  stopVoice();
  intro.remove();
}
