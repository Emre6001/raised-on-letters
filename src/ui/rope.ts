import { isCalm, wait } from './motion';

export type Point = [number, number];
/** Where the two ends are on the page right now. */
type Ends = () => [Point, Point];

export type Rope = {
  /** Both ends, on the page. Asked again whenever the page changes size. */
  hold(ends: Ends): void;
  /** Pulls it tight, so that it trembles. */
  tighten(): void;
  /** Lets the far end drop into the water, then takes it away. */
  drop(): Promise<void>;
  remove(): void;
};

const SVG = 'http://www.w3.org/2000/svg';
/** How far down a rope of this length hangs when its ends are `apart`. */
const hang = (apart: number, length: number) =>
  Math.sqrt(Math.max(0, length ** 2 - apart ** 2)) * 0.42;

/** Everything that is tied on the page. Ropes swing, and stand still once they have settled. */
export function createRopes(host: HTMLElement) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'ropes');
  svg.setAttribute('aria-hidden', 'true');
  host.append(svg);
  const moving = new Set<(dt: number) => boolean>();
  const placed = new Set<() => void>();
  let request = 0;
  let last = 0;
  const frame = (now: number) => {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    for (const move of moving) if (!move(dt)) moving.delete(move);
    request = moving.size ? requestAnimationFrame(frame) : 0;
  };
  const wake = (move: (dt: number) => boolean) => {
    moving.add(move);
    if (request) return;
    last = performance.now();
    request = requestAnimationFrame(frame);
  };
  const resize = () => {
    for (const place of placed) place();
  };
  addEventListener('resize', resize);

  /** `sag` is how far down it hangs. Without it, that depends on its length. */
  function lay(o: { thick: number; className?: string; sag?: number; length?: number }): Rope {
    const group = document.createElementNS(SVG, 'g');
    group.setAttribute('class', `rope ${o.className ?? ''}`.trim());
    const paths = ['edge', 'body', 'twist'].map((name, i) => {
      const path = document.createElementNS(SVG, 'path');
      path.setAttribute('class', name);
      path.setAttribute('stroke-width', String([o.thick + 4, o.thick, o.thick - 1][i]));
      group.append(path);
      return path;
    });
    svg.append(group);

    let ends: Ends = () => [
      [0, 0],
      [0, 0],
    ];
    let a: Point = [0, 0];
    let b: Point = [0, 0];
    /** The lowest point of the curve, which swings on a spring. */
    let low: Point | null = null;
    let speed: Point = [0, 0];
    let tight = false;
    let falling = 0;

    const target = (): Point => {
      const apart = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const length = Math.max(apart * (tight ? 1.002 : 1.07), tight ? 0 : (o.length ?? 110));
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (o.sag ?? hang(apart, length)) * 2];
    };
    const draw = () => {
      const [x, y] = low ?? target();
      const d = `M${a[0]} ${a[1]}Q${x} ${y} ${b[0]} ${b[1]}`;
      for (const path of paths) path.setAttribute('d', d);
    };
    const place = () => {
      const box = host.getBoundingClientRect();
      const [from, to] = ends();
      a = [from[0] - box.left, from[1] - box.top];
      if (!falling) b = [to[0] - box.left, to[1] - box.top];
    };
    const move = (dt: number) => {
      if (falling) {
        falling += 2400 * dt;
        b = [b[0], b[1] + falling * dt];
      }
      const goal = target();
      if (isCalm() || !low) low = goal;
      else {
        const [stiff, brake] = tight ? [1500, 9] : [170, 9];
        for (const i of [0, 1] as const) {
          speed[i] += (stiff * (goal[i] - low[i]) - brake * speed[i]) * dt;
          low[i] += speed[i] * dt;
        }
      }
      draw();
      const settled =
        Math.hypot(goal[0] - low[0], goal[1] - low[1]) < 0.3 && Math.hypot(...speed) < 4;
      return !!falling || !settled;
    };
    const remove = () => {
      moving.delete(move);
      placed.delete(update);
      group.remove();
    };
    const update = () => {
      place();
      wake(move);
    };
    placed.add(update);

    return {
      hold(next) {
        ends = next;
        update();
      },
      tighten() {
        tight = true;
        if (low) speed = [speed[0], speed[1] - 260];
        wake(move);
      },
      async drop() {
        falling = 1;
        group.classList.add('falling');
        wake(move);
        await wait(450);
        remove();
      },
      remove,
    };
  }

  return {
    lay,
    clear() {
      moving.clear();
      placed.clear();
      svg.replaceChildren();
    },
    destroy() {
      cancelAnimationFrame(request);
      removeEventListener('resize', resize);
      svg.remove();
    },
  };
}
export type Ropes = ReturnType<typeof createRopes>;
