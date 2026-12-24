import type { FigureShape, Stage } from '../engraving/stage';

export type Mood = 'awake' | 'sleepy' | 'asleep' | 'startled' | 'proud' | 'confused';
export type Place = 'bag' | 'floor';
export type Bounce = 'gulp' | 'swallow' | 'wake';

type Look = {
  stretch: [number, number];
  angle: number;
  pupil: number;
  shut: boolean;
  /** Seconds for one breath in, and how deep it is. */
  breath: number;
  depth: number;
};

const AWAKE: Look = {
  stretch: [1, 1],
  angle: 0,
  pupil: 7,
  shut: false,
  breath: 3.4,
  depth: 0.022,
};
const LOOKS: Record<Mood, Look> = {
  awake: AWAKE,
  sleepy: { ...AWAKE, stretch: [1.02, 0.95], shut: true, breath: 4.2 },
  asleep: { ...AWAKE, stretch: [1.04, 0.88], angle: -0.035, shut: true, breath: 5, depth: 0.04 },
  startled: { ...AWAKE, stretch: [0.98, 1.03], pupil: 9.5, breath: 1.2 },
  proud: { ...AWAKE, stretch: [0.98, 1.05], angle: 0.03, pupil: 8 },
  confused: { ...AWAKE, angle: -0.07, pupil: 5 },
};

/** [when from 0 to 1, wide, tall] */
const BOUNCES: Record<Bounce, { ms: number; frames: [number, number, number][] }> = {
  gulp: {
    ms: 170,
    frames: [
      [0, 1, 1],
      [0.5, 1.045, 0.95],
      [1, 1, 1],
    ],
  },
  swallow: {
    ms: 480,
    frames: [
      [0, 1, 1],
      [0.33, 1.07, 0.93],
      [0.66, 0.97, 1.05],
      [1, 1, 1],
    ],
  },
  wake: {
    ms: 620,
    frames: [
      [0, 1.04, 0.88],
      [0.45, 0.93, 1.13],
      [0.75, 1.03, 0.97],
      [1, 1, 1],
    ],
  },
};

/** Movement is drawn 12 times a second, like printed frames. */
const FPS = 12;
const CLIMB_MS = 750;
const BLINK_EVERY = 3700;
const BLINK_MS = 160;
/** Space for a creature in its corner, in shape pixels, and the size its body is brought to. */
const ROOM = { wide: 420, tall: 330, share: 0.8, below: 24 };
const BODY = { wide: 362, tall: 330, grow: 2.5 };
/** How high it sits when it is still in the bag, as a share of the corner's height. */
const IN_BAG = 0.17;

function between(frames: [number, number, number][], t: number): [number, number] {
  for (let i = 1; i < frames.length; i++) {
    const [t0, w0, h0] = frames[i - 1] as [number, number, number];
    const [t1, w1, h1] = frames[i] as [number, number, number];
    if (t <= t1) {
      const u = (t - t0) / (t1 - t0);
      return [w0 + (w1 - w0) * u, h0 + (h1 - h0) * u];
    }
  }
  return [1, 1];
}

/** Where the body is inside its square. */
export function boundsOf(mask: Uint8Array, size: number) {
  let [left, right, top, bottom] = [size, 0, size, 0];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if ((mask[y * size + x] ?? 0) > 127) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
  return { left, right, top, bottom };
}

export type Puppet = {
  setMood(mood: Mood): void;
  chew(open: boolean): void;
  bounce(kind: Bounce): void;
  /** Looks at a point on the page. */
  lookAt(x: number, y: number): void;
  /** Where its mouth is on the page. */
  mouthAt(): [number, number];
  /** Turns a place on the page into a place on its body. */
  bodyPoint(x: number, y: number): [number, number];
  setFace(eye: [number, number], mouth: [number, number]): void;
  setPlace(place: Place): Promise<void>;
  destroy(): void;
};

/** `corner` is the part of the page the creature stands in. */
export function createPuppet(
  stage: Stage,
  given: FigureShape,
  o: { ink: string; corner: HTMLElement; place?: Place; calm?: () => boolean },
): Puppet {
  const calm = o.calm ?? (() => false);
  // Its own copy, because the face can change
  const shape = { ...given };
  const figure = stage.addFigure(shape, o.ink);
  const body = boundsOf(shape.masks[0] as Uint8Array, shape.size);
  const fit = Math.min(
    BODY.grow,
    BODY.wide / (body.right - body.left + 1),
    BODY.tall / (body.bottom - body.top + 1),
  );
  const offCentre = (body.left + body.right - shape.size) / 2;
  const started = performance.now();
  let mood: Mood = 'awake';
  let open = false;
  let gaze: [number, number] = [0, 0];
  let bounce: { kind: Bounce; from: number } | null = null;
  let lift = o.place === 'floor' ? 0 : IN_BAG;
  let climb: { from: number; start: number; to: number; done: () => void } | null = null;
  let spot = { x: 0, y: 0, scale: 1 };

  function measure() {
    const corner = o.corner.getBoundingClientRect();
    const page = stage.canvas.getBoundingClientRect();
    const room = Math.min((corner.height * ROOM.share) / ROOM.tall, corner.width / ROOM.wide);
    const scale = room * fit;
    return {
      scale,
      x: corner.left - page.left + corner.width / 2 - offCentre * scale,
      y: corner.bottom - page.top - ROOM.below * room - lift * corner.height,
    };
  }

  let gone = false;
  function draw() {
    if (gone) return;
    const now = performance.now();
    if (climb) {
      const t = Math.min(1, (now - climb.start) / CLIMB_MS);
      // Overshoots a little and settles
      const ease = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
      lift = climb.from + (climb.to - climb.from) * ease;
      if (t === 1) {
        climb.done();
        climb = null;
      }
    }
    const look = LOOKS[mood];
    let [wide, tall] = look.stretch;
    let blink = false;
    if (!calm()) {
      const time = now - started;
      const breath = (1 - Math.cos((time / 1000 / look.breath) * Math.PI)) / 2;
      wide *= 1 - 0.4 * look.depth * breath;
      tall *= 1 + look.depth * breath;
      blink = time % BLINK_EVERY > BLINK_EVERY - BLINK_MS;
      if (bounce) {
        const { ms, frames } = BOUNCES[bounce.kind];
        const t = (now - bounce.from) / ms;
        if (t >= 1) bounce = null;
        else {
          const [w, h] = between(frames, t);
          wide *= w;
          tall *= h;
        }
      }
    }
    spot = measure();
    const shut = blink || look.shut;
    const twoPoses = shape.masks.length > 1;
    figure.draw({
      ...spot,
      mask: open && twoPoses ? 1 : 0,
      stretch: [wide, tall],
      angle: look.angle,
      pupil: { x: shut ? 0 : gaze[0] * 5, y: shut ? 0 : gaze[1] * 5, size: look.pupil, shut },
      mouth: open && !twoPoses ? 1 : 0,
    });
  }

  let request = 0;
  let last = -1;
  const loop = () => {
    const step = Math.floor((performance.now() / 1000) * FPS);
    if (step !== last) {
      last = step;
      // Without motion it is drawn only when something about it changes
      if (!calm() || climb) draw();
    }
    request = requestAnimationFrame(loop);
  };
  const point = ([x, y]: [number, number]): [number, number] => {
    const page = stage.canvas.getBoundingClientRect();
    return [
      page.left + spot.x + (x - shape.size / 2) * spot.scale,
      page.top + spot.y + (y - shape.feet) * spot.scale,
    ];
  };

  draw();
  stage.onResize(draw);
  loop();
  const changed = () => {
    // Without motion nothing else would redraw it
    if (calm()) draw();
  };

  return {
    setMood(next) {
      mood = next;
      changed();
    },
    chew(next) {
      open = next;
      changed();
    },
    bounce(kind) {
      if (!calm()) bounce = { kind, from: performance.now() };
    },
    lookAt(x, y) {
      const [ex, ey] = point(shape.eye);
      const far = Math.hypot(x - ex, y - ey) || 1;
      gaze = [(x - ex) / far, (y - ey) / far];
      changed();
    },
    mouthAt: () => point(shape.mouth),
    bodyPoint(x, y) {
      const page = stage.canvas.getBoundingClientRect();
      return [
        (x - page.left - spot.x) / spot.scale + shape.size / 2,
        (y - page.top - spot.y) / spot.scale + shape.feet,
      ];
    },
    setFace(eye, mouth) {
      shape.eye = eye;
      shape.mouth = mouth;
      changed();
    },
    setPlace(place) {
      const to = place === 'bag' ? IN_BAG : 0;
      if (calm() || to === lift) {
        lift = to;
        draw();
        return Promise.resolve();
      }
      return new Promise((done) => {
        climb = { from: lift, start: performance.now(), to, done };
      });
    },
    destroy() {
      cancelAnimationFrame(request);
      gone = true;
      figure.destroy();
    },
  };
}
