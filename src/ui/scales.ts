import content from '../../content/night3.json';
import { button, make } from './element';
import { fill } from './fill';
import { wiggle } from './motion';

const { labels } = content;
/** Half a beam, and how high it hangs, in the picture's own units. */
const ARM = 36;
const TOP = 14;
/** How far it can turn, and how much of a lean turns it that far. */
const MOST = 20;
const FULL = 0.11;

/** One small market scale for each job, with "she" on the left pan and "he" on the right. */
export function createScales(
  host: HTMLElement,
  jobs: readonly string[],
  press: (job: string) => void,
) {
  const row = make('div', 'scales', host);
  const needle = 52;
  const pan = (x: number, word: string) =>
    `<g class="pan"><path d="M${x} ${TOP}l-12 27h24z"/><path class="bowl" d="M${x - 17} ${TOP + 27}h34q-5 9-17 9t-17-9z"/><text x="${x}" y="${TOP + 54}" text-anchor="middle">${word}</text></g>`;
  const scales = new Map(
    jobs.map((job) => {
      const b = button(row, '', () => press(job), 'scale');
      const zone = needle * Math.sin((((content.level / FULL) * MOST) / 180) * Math.PI);
      b.insertAdjacentHTML(
        'beforeend',
        `<svg viewBox="0 0 120 84" aria-hidden="true"><path class="post" d="M57 ${TOP}h6V74h16v6H41v-6h16z"/><path class="zone" d="M${60 - zone} ${TOP + 40}h${2 * zone}v13h-${2 * zone}z"/><g class="beam"><path d="M${60 - ARM} ${TOP - 2}h${2 * ARM}v4h-${2 * ARM}z"/><path class="needle" d="M60 ${TOP}v${needle}"/></g>${pan(60 - ARM, 'she')}${pan(60 + ARM, 'he')}</svg>`,
      );
      const state = make('span', 'for-screen-readers', make('span', '', b, `${job} `));
      return [job, { b, state }] as const;
    }),
  );
  return {
    set(leans: Record<string, number>, level: number) {
      for (const [job, { b, state }] of scales) {
        const lean = leans[job] ?? 0;
        const isLevel = Math.abs(lean) <= level;
        // The side it leans to goes down
        const turn = -Math.max(-1, Math.min(1, lean / FULL)) * MOST;
        const drop = Math.sin((turn / 180) * Math.PI) * ARM;
        const [left, right] = b.querySelectorAll<SVGElement>('.pan');
        (b.querySelector('.beam') as SVGElement).style.transform = `rotate(${turn}deg)`;
        (left as SVGElement).style.transform = `translateY(${-drop}px)`;
        (right as SVGElement).style.transform = `translateY(${drop}px)`;
        b.classList.toggle('level', isLevel);
        const side = lean > 0 ? 'she' : 'he';
        state.textContent = isLevel ? labels.level : fill(labels.leans, { side });
      }
    },
    wiggle(job: string) {
      const scale = scales.get(job);
      if (scale) wiggle(scale.b);
    },
  };
}
