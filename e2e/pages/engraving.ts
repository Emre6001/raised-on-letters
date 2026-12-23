import { pell } from '../../src/creature/readymade/pell';
import { engravePixels, heightOf } from '../../src/engraving/engrave';
import { INKS } from '../../src/engraving/inks';
import { createStage, type Pose } from '../../src/engraving/stage';
import { paintCounter } from '../../src/scenes/counter';

const host = document.getElementById('host') as HTMLElement;
const t0 = performance.now();
host.append(paintCounter());
const backgroundMs = performance.now() - t0;
const stage = await createStage(host);
const shape = pell();
const figure = stage.addFigure(shape, INKS.counter.creature);

const scale = Math.min(1, innerWidth / 520);
const pose: Pose = {
  mask: 0,
  x: innerWidth / 2,
  y: innerHeight * 0.8,
  scale,
  stretch: [1, 1],
  angle: 0,
  pupil: { x: 0, y: 0, size: 7, shut: false },
  mouth: 0,
};
figure.draw(pose);
stage.renderNow();

// Waiting for the graphics card costs 10 ms or more even for an empty picture, so many draws
// share one wait. What is left is the cost of drawing.
const rounds: number[] = [];
for (let round = 0; round < 7; round++) {
  await new Promise(requestAnimationFrame);
  const from = performance.now();
  for (let i = 0; i < 20; i++) {
    const squash = 1 + Math.sin(i / 3) * 0.03;
    figure.draw({ ...pose, stretch: [1 / squash, squash] });
    if (i < 19) stage.render();
    else stage.renderNow();
  }
  rounds.push((performance.now() - from) / 20);
}
rounds.sort((a, b) => a - b);
figure.draw(pose);
stage.renderNow();
const result = {
  webgl: stage.webgl,
  frameMs: rounds[3] ?? 0,
  slowMs: rounds[6] ?? 0,
  backgroundMs,
};
const out = document.createElement('p');
out.id = 'out';
out.textContent = `frame ${result.frameMs.toFixed(1)} ms, slowest ${result.slowMs.toFixed(1)} ms, background ${backgroundMs.toFixed(0)} ms, ${stage.webgl ? 'WebGL' : 'no WebGL'}`;
host.append(out);

/** Share of ink in a patch of the creature, drawn by the stage and by the plain formula. */
function compare() {
  stage.renderNow();
  const N = shape.size;
  const copy = document.createElement('canvas');
  copy.width = copy.height = N;
  const g = copy.getContext('2d') as CanvasRenderingContext2D;
  const zoom = stage.canvas.width / stage.canvas.clientWidth;
  const s = scale * zoom;
  g.drawImage(
    stage.canvas,
    pose.x * zoom - (N / 2) * s,
    pose.y * zoom - shape.feet * s,
    N * s,
    N * s,
    0,
    0,
    N,
    N,
  );
  const drawn = g.getImageData(0, 0, N, N).data;
  const mask = shape.masks[0] as Uint8Array;
  const plain = engravePixels(mask, heightOf(mask, N, N), N, N, {
    ink: INKS.counter.creature,
    pitch: (innerWidth < 800 ? 5 : 4.6) / scale,
  });
  const patch = (px: ArrayLike<number>, x0: number, y0: number) => {
    let ink = 0;
    for (let y = y0; y < y0 + 30; y++)
      for (let x = x0; x < x0 + 30; x++) ink += (238 - (px[(y * N + x) * 4] ?? 0)) / 80 / 900;
    return ink;
  };
  const spots: [number, number][] = [
    [240, 170],
    [330, 240],
    [220, 280],
    [205, 330],
  ];
  return spots.map(([x, y]) => [patch(drawn, x, y), patch(plain, x, y)]);
}
Object.assign(window, { bench: { ...result, compare } });
