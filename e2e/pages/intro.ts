import '@fontsource/alegreya';
import content from '../../content/intro.json';
import { H, paintIntro, W } from '../../src/scenes/intro/pictures';

// Every scene at four moments, side by side
await document.fonts.load('30px Alegreya');
const from = performance.now();
const scenes = paintIntro();
document.title = `painted in ${Math.round(performance.now() - from)} ms`;
for (const { scene, seconds } of content.lines)
  for (const p of [0.12, 0.38, 0.66, 0.95]) {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    scenes[scene]?.(canvas.getContext('2d') as CanvasRenderingContext2D, p, p * seconds);
    document.querySelector('main')?.append(canvas);
  }
