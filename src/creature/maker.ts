import content from '../../content/creature.json';
import { sound } from '../audio/sound';
import { INKS } from '../engraving/inks';
import { createStage, type FigureShape } from '../engraving/stage';
import { CARDS, type Quirk, type QuirkCard, resolveCard } from '../rules/quirks';
import { isCalm } from '../ui/motion';
import type { Room } from '../ui/room';
import { buildShape, type Stroke } from './body';
import { type Creature, drawn, readymade, withEye } from './creature';
import { showHabit } from './habits';
import { portrait } from './portrait';
import { createPuppet, type Puppet } from './puppet';
import { READYMADE, type ReadymadeId } from './readymade';
import { checkPlayerText } from './speech';

const SIZE = 480;
const INK = INKS.counter.creature;
const text = content.maker;

const make = <T extends keyof HTMLElementTagNameMap>(
  tag: T,
  className: string,
  parent: HTMLElement,
  words = '',
): HTMLElementTagNameMap[T] => {
  const element = document.createElement(tag);
  element.className = className;
  if (words) element.textContent = words;
  parent.append(element);
  return element;
};

/** The square the player draws on. It only ever adds the newest bit of line, so it stays fast. */
function createPad(host: HTMLElement, onChange: () => void) {
  const canvas = make('canvas', 'pad', host);
  canvas.width = canvas.height = SIZE;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Drawing paper. You can also choose a creature instead.');
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  let strokes: Stroke[] = [];
  let current: Stroke | null = null;

  const paint = (points: Stroke) => {
    const [first, ...rest] = points;
    if (!first) return;
    g.lineWidth = 9;
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = INKS.counter.world;
    g.beginPath();
    g.moveTo(...first);
    for (const p of rest) g.lineTo(...p);
    if (!rest.length) g.lineTo(first[0] + 0.1, first[1]);
    g.stroke();
  };
  const changed = () => {
    canvas.dataset.lines = String(strokes.length);
    onChange();
  };
  const redraw = () => {
    g.clearRect(0, 0, SIZE, SIZE);
    strokes.forEach(paint);
    changed();
  };
  const at = (e: PointerEvent): [number, number] => {
    const box = canvas.getBoundingClientRect();
    const scale = SIZE / box.width;
    return [Math.round((e.clientX - box.left) * scale), Math.round((e.clientY - box.top) * scale)];
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    sound.unlock();
    canvas.setPointerCapture(e.pointerId);
    current = [at(e)];
    strokes.push(current);
    paint(current);
    changed();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!current || !e.isPrimary) return;
    const from = current.at(-1) as [number, number];
    const added: Stroke = [from];
    const events = e.getCoalescedEvents?.() ?? [];
    for (const each of events.length ? events : [e]) {
      const [x, y] = at(each);
      const [px, py] = added.at(-1) as [number, number];
      if (Math.hypot(x - px, y - py) >= 2) added.push([x, y]);
    }
    if (added.length < 2) return;
    current.push(...added.slice(1));
    paint(added);
  });
  const stop = () => {
    current = null;
  };
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);
  canvas.dataset.lines = '0';
  return {
    strokes: () => strokes,
    undo() {
      strokes.pop();
      redraw();
    },
    clear() {
      strokes = [];
      redraw();
    },
  };
}

/** The nearest place on the body, so that an eye never floats beside it. */
function onBody({ masks, size }: FigureShape, [x, y]: [number, number]): [number, number] {
  let best: [number, number] = [x, y];
  let closest = Number.POSITIVE_INFINITY;
  masks[0]?.forEach((v, i) => {
    if (v < 128) return;
    const at: [number, number] = [i % size, Math.floor(i / size)];
    const away = (at[0] - x) ** 2 + (at[1] - y) ** 2;
    if (away < closest) {
      closest = away;
      best = at;
    }
  });
  return best;
}

type Look = { shape: FigureShape; id: ReadymadeId | null };

/** The player draws or chooses a creature, then says who it is. */
export async function openMaker(
  room: Room,
  { rng, say }: { rng: () => number; say(): string },
): Promise<Creature> {
  const maker = make('div', 'maker unfold', room.desk);
  const drawing = make('div', 'drawing', maker);
  const shelf = make('div', 'shelf', maker);
  const window_ = make('div', 'showing', maker);
  const form = make('form', 'about', maker);
  make('h2', '', drawing, text.draw);
  make('h2', '', window_, text.result);
  make('h2', '', shelf, text.pick);
  const result = make('div', 'result', window_);
  result.setAttribute('role', 'img');
  const stage = await createStage(result);
  const says = make('div', 'says', result);
  const quirkLine = make('p', 'quirk', window_);

  let look: Look | null = null;
  let puppet: Puppet | null = null;
  /** Counts up when something new is shown, so that an old demonstration stops. */
  let showing = 0;
  let quiet = 0;

  const button = (host: HTMLElement, label: string, onPress: () => void, className = '') => {
    const b = make('button', className, host, label);
    b.type = 'button';
    b.addEventListener('click', () => {
      sound.unlock();
      onPress();
    });
    return b;
  };
  const step = (name: 'draw' | 'look' | 'about') => {
    maker.dataset.step = name;
    scrollTo(0, 0);
  };

  function demonstrate(quirk: Quirk) {
    const actor = puppet;
    if (!actor) return;
    const mine = ++showing;
    actor.setMood('awake');
    const speak = (word = say()) => {
      says.textContent = word;
      says.classList.add('on');
      clearTimeout(quiet);
      quiet = window.setTimeout(() => says.classList.remove('on'), 900);
      sound.speak(word, content.voices[quirk], (open) => mine === showing && actor.chew(open));
      return word;
    };
    void showHabit(quirk, actor, speak, () => mine !== showing);
  }

  function show(next: Look | null) {
    showing++;
    look = next;
    puppet?.destroy();
    puppet = next
      ? createPuppet(stage, next.shape, {
          ink: INK,
          corner: result,
          place: 'floor',
          calm: isCalm,
        })
      : null;
    result.classList.toggle('empty', !next);
    quirkLine.replaceChildren();
    if (next?.id) {
      const { name, caption } = content.cards[content.readymade[next.id].quirk as Quirk];
      make('b', '', quirkLine, name);
      quirkLine.append(`: ${caption.charAt(0).toLowerCase()}${caption.slice(1)}`);
    }
    keep.disabled = !next;
    change.textContent = next?.id ? 'Draw my own' : 'Change the drawing';
    change.hidden = !next;
    over.hidden = !next || !!next.id;
    result.setAttribute('aria-label', next ? 'Your creature' : 'Your creature will appear here');
  }

  // Left: the drawing

  const pad = createPad(drawing, () => sync());
  const tools = make('div', 'row', drawing);
  const finished = button(
    tools,
    "I'm finished",
    () => {
      show({ shape: buildShape(pad.strokes()), id: null });
      puppet?.bounce('wake');
      sound.tune(1);
      step('look');
      room.message(text.nudge);
      room.offerFocus(keep);
    },
    'main',
  );
  const undo = button(tools, 'Undo', pad.undo);
  const clear = button(tools, 'Start over', pad.clear);
  const sync = () => {
    finished.disabled = undo.disabled = clear.disabled = !pad.strokes().length;
  };

  // Right: what became of it

  const choices = make('div', 'row', window_);
  const keep = button(choices, 'Keep it', () => tellAbout(), 'main');
  const backToDrawing = () => {
    show(null);
    step('draw');
    room.message(text.look);
    room.offerFocus(finished.disabled ? (shelf.querySelector('button') ?? maker) : finished);
  };
  const change = button(choices, 'Change the drawing', backToDrawing);
  const over = button(choices, 'Start over', () => {
    pad.clear();
    backToDrawing();
  });
  result.addEventListener('click', (e) => {
    if (!look || look.id || !puppet) return;
    const { eye, mouth } = withEye(
      look.shape,
      onBody(look.shape, puppet.bodyPoint(e.clientX, e.clientY)),
    );
    look.shape = { ...look.shape, eye, mouth };
    puppet.setFace(eye, mouth);
    sound.crumb();
  });

  // Or one of the four that are already here

  for (const id of Object.keys(READYMADE) as ReadymadeId[]) {
    const { name, quirk } = content.readymade[id];
    const thumb = button(
      shelf,
      '',
      () => {
        show({ shape: READYMADE[id](), id });
        step('look');
        room.message(text.chosen);
        demonstrate(quirk as Quirk);
        room.offerFocus(keep);
      },
      'thumb',
    );
    const picture = portrait(READYMADE[id](), INK);
    picture.setAttribute('aria-hidden', 'true');
    thumb.append(picture, name);
    make('small', '', thumb, content.cards[quirk as Quirk].name);
  }

  // Who is it?

  let card: QuirkCard = 'none';
  let done: (c: Creature) => void = () => {};
  const finishedMaking = new Promise<Creature>((resolve) => {
    done = resolve;
  });

  function tellAbout() {
    if (!look) return;
    const { id, shape } = look;
    const known = id ? content.readymade[id] : null;
    const before = form.dataset.of;
    form.dataset.of = id ?? 'drawn';
    // Coming back to the same creature keeps what was written
    if (before !== form.dataset.of) {
      form.replaceChildren();
      card = 'none';
      const name = make('label', '', form, text.name);
      const nameBox = make('input', 'field', name);
      nameBox.name = 'name';
      nameBox.maxLength = 20;
      nameBox.autocomplete = 'off';
      nameBox.value = known?.name ?? '';
      const story = make('label', '', form, text.story);
      const storyBox = make('textarea', 'field', story);
      storyBox.name = 'about';
      storyBox.rows = 3;
      storyBox.maxLength = 300;
      storyBox.placeholder = text.storyHint;
      storyBox.value = known?.about ?? '';
      if (!known) askQuirk();
      make('p', 'problem', form).setAttribute('role', 'alert');
      const row = make('div', 'row', form);
      const go = make('button', 'main', row, 'Start Night 1');
      go.type = 'submit';
      button(row, 'Back', () => {
        step(look ? 'look' : 'draw');
        room.message(look?.id ? text.chosen : text.nudge);
        room.offerFocus(keep);
      });
    }
    form.onsubmit = (e) => {
      e.preventDefault();
      sound.unlock();
      const field = (n: string) => (form.elements.namedItem(n) as HTMLInputElement).value.trim();
      const story = checkPlayerText(field('about'));
      const name = field('name');
      if (!name || !story.ok) {
        const problem = form.querySelector('.problem') as HTMLElement;
        problem.textContent = name && !story.ok ? story.say : text.needsName;
        sound.thud();
        (form.elements.namedItem(name ? 'about' : 'name') as HTMLElement).focus();
        return;
      }
      done(
        id
          ? readymade(id, name, story.text)
          : drawn({
              name,
              about: story.text,
              strokes: pad.strokes(),
              eye: shape.eye,
              card,
              quirk: resolveCard(card, rng),
            }),
      );
    };
    step('about');
    room.message(text.about);
    if (!known) form.querySelector('input')?.focus({ preventScroll: true });
    else room.offerFocus(form.querySelector('input') as HTMLElement);
  }

  function askQuirk() {
    const cards = make('fieldset', 'cards', form);
    make('legend', '', cards, text.quirk);
    for (const id of CARDS) {
      const { name, caption } = content.cards[id];
      const label = make('label', 'card', cards);
      const input = make('input', '', label);
      input.type = 'radio';
      input.name = 'card';
      input.checked = id === 'none';
      make('b', '', label, name);
      make('span', '', label, caption);
      input.addEventListener('change', () => {
        card = id;
        if (id !== 'none' && id !== 'surprise') demonstrate(id);
        else {
          showing++;
          puppet?.setMood(id === 'surprise' ? 'confused' : 'awake');
        }
      });
    }
  }

  const look_ = (e: PointerEvent) => puppet?.lookAt(e.clientX, e.clientY);
  addEventListener('pointermove', look_);
  sync();
  show(null);
  step('draw');
  room.message(text.look);

  const creature = await finishedMaking;
  showing++;
  clearTimeout(quiet);
  removeEventListener('pointermove', look_);
  (puppet as Puppet | null)?.destroy();
  stage.destroy();
  maker.remove();
  return creature;
}
