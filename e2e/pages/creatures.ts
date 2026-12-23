import { portrait } from '../../src/creature/portrait';
import { READYMADE } from '../../src/creature/readymade';
import { stranger } from '../../src/creature/readymade/stranger';
import { INKS } from '../../src/engraving/inks';

const main = document.querySelector('main') as HTMLElement;
const shapes = [...Object.values(READYMADE), stranger].map((make) => make());
for (const mask of [0, 1])
  for (const s of shapes) main.append(portrait(s, INKS.counter.creature, mask));
for (const s of shapes) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = s.size;
  const image = new ImageData(s.size, s.size);
  (s.masks[0] as Uint8Array).forEach((v, i) => {
    image.data[i * 4 + 3] = v;
  });
  canvas.getContext('2d')?.putImageData(image, 0, 0);
  canvas.className = 'small';
  main.append(canvas);
}
