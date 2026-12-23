import {
  AccessibilitySystem,
  Application,
  Container,
  extensions,
  Graphics,
  isWebGLSupported,
} from 'pixi.js';
import 'pixi.js/accessibility';
import { engravePixels, heightOf } from './engrave';
import { PAPER } from './inks';
import { createEngravedMesh } from './shader';

/** Where a figure stands and what its face does, in page pixels. */
export type Pose = {
  mask: number;
  x: number;
  y: number;
  /** Page pixels per shape pixel. */
  scale: number;
  /** Stretch around the feet: [wide, tall]. */
  stretch: [number, number];
  angle: number;
  pupil: { x: number; y: number; size: number; shut: boolean };
  mouth: number;
};

export type FigureShape = {
  masks: Uint8Array[];
  size: number;
  eye: [number, number];
  /** Two-headed creatures. */
  otherEyes?: [number, number][];
  /** Radius of an eye. Small creatures need small ones. */
  eyeSize?: number;
  mouth: [number, number];
  /** The row the feet stand on. Stretching and turning happen around the middle of this row. */
  feet: number;
};

export type Figure = {
  draw(pose: Pose): void;
  setInk(ink: string): void;
  destroy(): void;
};

export type Stage = {
  webgl: boolean;
  canvas: HTMLCanvasElement;
  addFigure(shape: FigureShape, ink: string): Figure;
  /** Draws now instead of at the next frame. */
  render(): void;
  /** Draws now and waits for the graphics card, for measuring and for taking pictures. */
  renderNow(): void;
  onResize(fn: () => void): void;
  destroy(): void;
};

const EYE = 13;
const PUPIL = '#4A0D1B';

/** Read at every draw, because the player can move the eye. */
const faceOf = (shape: FigureShape) => ({
  eyes: [shape.eye, ...(shape.otherEyes ?? [])],
  unit: (shape.eyeSize ?? EYE) / EYE,
});

/** Thicker lines on small screens, measured in page pixels. */
const pitchFor = (width: number) => (width < 800 ? 5 : 4.6);

function sizeOf(host: HTMLElement) {
  return { width: host.clientWidth || innerWidth, height: host.clientHeight || innerHeight };
}

/** Runs `draw` once in the next frame, however often it is asked. */
function oncePerFrame(draw: () => void) {
  let waiting = 0;
  return {
    ask() {
      waiting ||= requestAnimationFrame(() => {
        waiting = 0;
        draw();
      });
    },
    stop: () => cancelAnimationFrame(waiting),
  };
}

// Pixi adds a button for screen readers that leads nowhere here. The page has its own buttons.
extensions.remove(AccessibilitySystem);

async function webglStage(host: HTMLElement): Promise<Stage> {
  const app = new Application();
  const resolution = Math.min(devicePixelRatio || 1, 2);
  await app.init({
    preference: 'webgl',
    backgroundAlpha: 0,
    antialias: true,
    autoDensity: true,
    autoStart: false,
    sharedTicker: false,
    resolution,
    ...sizeOf(host),
  });
  const frame = oncePerFrame(() => app.render());
  const listeners: (() => void)[] = [];
  const resized = new ResizeObserver(() => {
    const { width, height } = sizeOf(host);
    app.renderer.resize(width, height);
    for (const fn of listeners) fn();
    frame.ask();
  });
  resized.observe(host);

  return {
    webgl: true,
    canvas: app.canvas,
    onResize: (fn) => listeners.push(fn),
    render: () => app.render(),
    renderNow() {
      app.render();
      const gl = (app.renderer as unknown as { gl: WebGL2RenderingContext }).gl;
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    },
    addFigure(shape, firstInk) {
      let ink = firstInk;
      const { size, feet } = shape;
      const body = new Container();
      body.pivot.set(size / 2, feet);
      const meshes = shape.masks.map((mask) =>
        createEngravedMesh(mask, heightOf(mask, size, size), size, size, ink),
      );
      const face = new Graphics();
      const mouth = new Graphics();
      body.addChild(...meshes.map((m) => m.view), mouth, face);
      app.stage.addChild(body);
      return {
        setInk(next) {
          ink = next;
          for (const m of meshes) m.update({ ink });
          frame.ask();
        },
        draw(pose) {
          body.position.set(pose.x, pose.y);
          body.scale.set(pose.scale * pose.stretch[0], pose.scale * pose.stretch[1]);
          body.rotation = pose.angle;
          const pitch = pitchFor(app.screen.width) / pose.scale;
          meshes.forEach((m, i) => {
            m.view.visible = i === pose.mask;
            m.update({ pitch, zoom: pose.scale * resolution });
          });
          const { x, y, size: r, shut } = pose.pupil;
          const { eyes, unit } = faceOf(shape);
          face.clear();
          for (const [ex, ey] of eyes)
            face
              .circle(ex, ey, EYE * unit)
              .fill(PAPER)
              .ellipse(ex + x * unit, ey + y * unit, r * unit, (shut ? 1.6 : r) * unit)
              .fill(PUPIL);
          mouth.clear();
          if (pose.mouth > 0)
            mouth.ellipse(...shape.mouth, 11 * unit, 9 * unit * pose.mouth).fill(PUPIL);
          frame.ask();
        },
        destroy() {
          for (const m of meshes) m.destroy();
          body.destroy({ children: true });
          frame.ask();
        },
      };
    },
    destroy() {
      frame.stop();
      resized.disconnect();
      // Plain `true` would also free what other stages on the page are still using
      app.destroy({ removeView: true, releaseGlobalResources: false }, { children: true });
    },
  };
}

/** Without WebGL each pose is engraved once and moved around as a still picture. */
function plainStage(host: HTMLElement): Stage {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  const drawings = new Set<() => void>();
  const listeners: (() => void)[] = [];
  const render = () => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const draw of drawings) draw();
  };
  const frame = oncePerFrame(render);
  const resize = () => {
    const { width, height } = sizeOf(host);
    canvas.width = width;
    canvas.height = height;
  };
  resize();
  const resized = new ResizeObserver(() => {
    resize();
    for (const fn of listeners) fn();
    frame.ask();
  });
  resized.observe(host);

  return {
    webgl: false,
    canvas,
    onResize: (fn) => listeners.push(fn),
    render,
    renderNow: render,
    addFigure(shape, firstInk) {
      const { size, feet } = shape;
      let pictures: HTMLCanvasElement[] = [];
      const engrave = (ink: string) => {
        pictures = shape.masks.map((mask) => {
          const picture = document.createElement('canvas');
          picture.width = picture.height = size;
          const pixels = engravePixels(mask, heightOf(mask, size, size), size, size, {
            ink,
            pitch: 7,
          });
          picture.getContext('2d')?.putImageData(new ImageData(pixels, size, size), 0, 0);
          return picture;
        });
      };
      engrave(firstInk);
      let pose: Pose | null = null;
      const draw = () => {
        const picture = pose && pictures[pose.mask];
        if (!pose || !picture) return;
        g.setTransform(1, 0, 0, 1, pose.x, pose.y);
        g.rotate(pose.angle);
        g.scale(pose.scale * pose.stretch[0], pose.scale * pose.stretch[1]);
        g.translate(-size / 2, -feet);
        g.drawImage(picture, 0, 0);
        const oval = (x: number, y: number, rx: number, ry: number, color: string) => {
          g.fillStyle = color;
          g.beginPath();
          g.ellipse(x, y, rx, ry, 0, 0, 7);
          g.fill();
        };
        const { x, y, size: r, shut } = pose.pupil;
        const { eyes, unit } = faceOf(shape);
        if (pose.mouth > 0) oval(...shape.mouth, 11 * unit, 9 * unit * pose.mouth, PUPIL);
        for (const [ex, ey] of eyes) {
          oval(ex, ey, EYE * unit, EYE * unit, PAPER);
          oval(ex + x * unit, ey + y * unit, r * unit, (shut ? 1.6 : r) * unit, PUPIL);
        }
      };
      drawings.add(draw);
      return {
        setInk(ink) {
          engrave(ink);
          frame.ask();
        },
        draw(next) {
          pose = next;
          frame.ask();
        },
        destroy() {
          drawings.delete(draw);
          frame.ask();
        },
      };
    },
    destroy() {
      frame.stop();
      resized.disconnect();
      canvas.remove();
    },
  };
}

export async function createStage(host: HTMLElement): Promise<Stage> {
  let stage: Stage | null = null;
  if (isWebGLSupported()) stage = await webglStage(host).catch(() => null);
  stage ??= plainStage(host);
  Object.assign(stage.canvas.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
  stage.canvas.setAttribute('aria-hidden', 'true');
  host.append(stage.canvas);
  return stage;
}
