import { sound } from '../audio/sound';
import type { Mail } from '../rules/night1';
import { isCalm, wait } from './motion';

/** The cut follows a slightly wobbly line, 52 units from the top of a 600 x 345 envelope. */
const CUT = Array.from({ length: 51 }, (_, i) => {
  const x = i * 12;
  return `${x} ${(52 + Math.sin(x * 12.9898) * 5.5).toFixed(1)}`;
});
const RIGHTWARD = CUT.join('L');
const LEFTWARD = [...CUT].reverse().join('L');

const escapeText = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const lines = (n: number, line: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => line(i)).join('');

function drawFront(mail: Mail): string {
  const paper = mail.old ? 'var(--old-paper)' : 'var(--paper)';
  const shade = lines(
    15,
    (i) => `<path d="M0 ${340 - i * 5}H600" stroke-width="${(2.6 - i * 0.16).toFixed(2)}"/>`,
  );
  const ring = (x: number, y: number, wide: number) => (r: number) =>
    `<ellipse cx="${x}" cy="${y}" rx="${r * wide}" ry="${r}"/>`;
  const stains = mail.old
    ? `<g fill="none" stroke="#7d979c" stroke-width="1.6">${[60, 54, 47, 39, 30]
        .map(ring(215, 226, 2.1))
        .join('')}${[40, 34, 27].map(ring(470, 290, 1.6)).join('')}</g>`
    : '';
  const sky = lines(
    13,
    (i) => `<path d="M462 ${88 + i * 8}H552" stroke-width="${(1 + i * 0.17).toFixed(2)}"/>`,
  );
  const stamp = `<rect x="452" y="76" width="110" height="122" fill="var(--paper)" stroke="var(--accent)" stroke-width="7" stroke-dasharray="1 9" stroke-linecap="round"/>
    <g stroke="var(--accent)">${sky}</g>
    <path d="M497 182l5-62h12l5 62zM499 118v-14h18v14zM497 104l11-11 11 11z" fill="var(--paper)" stroke="var(--accent)" stroke-width="2.4"/>
    <path d="M499 160h18M500 140h15" stroke="var(--accent)" stroke-width="7"/>`;
  const waves = lines(4, (i) => `<path d="M322 ${96 + i * 13}q14-9 28 0t28 0t28 0t28 0"/>`);
  const postmark = `<g fill="none" stroke="var(--ink)" stroke-width="2.6" opacity=".85"><circle cx="410" cy="116" r="40"/><circle cx="410" cy="116" r="29"/>${waves}</g>
    <rect x="376" y="105" width="68" height="23" fill="${paper}"/>
    <text x="410" y="123" font-size="20" text-anchor="middle" fill="var(--ink)">${mail.year}</text>`;
  const [name = '', street = ''] = mail.to.map(escapeText);
  const address = `<g fill="var(--ink)" font-style="italic" font-size="33">
    <text x="70" y="212" xml:space="preserve" opacity="${mail.old ? 0.7 : 1}">${name}</text>
    <text x="92" y="254" xml:space="preserve" opacity="${mail.old ? 0.45 : 1}">${street}</text></g>`;
  const label = `<g transform="rotate(-5 420 285)"><rect x="318" y="262" width="236" height="42" fill="${paper}" stroke="var(--accent)" stroke-width="3"/>
    <text x="436" y="290" text-anchor="middle" font-size="21" font-weight="700" fill="var(--accent)">${escapeText(mail.reason)}</text></g>`;
  const wax = mail.wax
    ? `<path d="M300 8c26-3 42 14 45 36s-10 46-41 50-52-16-51-43 20-40 47-43z" fill="var(--accent)"/>
    <g fill="none" stroke="var(--paper)" stroke-width="1.8"><circle cx="299" cy="51" r="31"/><circle cx="299" cy="51" r="26"/><circle cx="299" cy="51" r="21"/><path d="M287 62l5-22h14l5 22zM293 38l6-7 6 7"/></g>`
    : '';
  return `<rect width="600" height="345" fill="${paper}"/>
    <g stroke="var(--ink)" opacity=".55">${shade}</g>${stains}
    <path d="M1 1H599V344H1Z" stroke="var(--ink)" fill="none" stroke-width="2.4" opacity=".8"/>
    ${stamp}${postmark}${address}${label}${wax}`;
}

/** A closed envelope that only lies there. */
export function pictureOf(mail: Mail): HTMLElement {
  const picture = document.createElement('div');
  picture.innerHTML = `<svg viewBox="0 0 600 345" aria-hidden="true">${drawFront(mail)}</svg>`;
  return picture;
}

function draw(mail: Mail): string {
  const front = drawFront(mail);
  const paper = mail.old ? 'var(--old-paper)' : 'var(--paper)';
  return `<svg viewBox="0 0 600 345" aria-hidden="true">
    <clipPath id="above-cut"><path d="M0-10H600V52L${LEFTWARD}Z"/></clipPath>
    <clipPath id="below-cut"><path d="M${RIGHTWARD}V355H0Z"/></clipPath>
    <g class="folded"><rect x="34" y="70" width="532" height="150" fill="${paper}" stroke="var(--ink)" stroke-width="2.4"/>
      <path d="M34 145H566" stroke="var(--ink)" stroke-width="1.6" opacity=".5"/>
      <path d="M66 95H500M66 120H440" stroke="var(--ink)" stroke-width="3" opacity=".45" stroke-dasharray="46 12 70 10 28 14"/></g>
    <g class="body" clip-path="url(#below-cut)">${front}</g>
    <g class="strip"><g clip-path="url(#above-cut)">${front}</g></g>
    <g class="whole">${front}</g>
    <path class="cut-here" d="M8 52H592" stroke="var(--accent)" stroke-width="3" stroke-dasharray="11 9" fill="none"/>
    <path class="slit" d="M${RIGHTWARD}" pathLength="1" stroke="var(--shadow)" stroke-width="8" fill="none" stroke-dasharray="1 1" stroke-dashoffset="1"/>
  </svg>`;
}

/**
 * An envelope lands on the desk, the player cuts it open, and the folded letter slides out.
 * Resolves when the letter is ready to unfold. `react` lets the creature notice.
 * `pace` 0.5 opens it in half the time.
 */
export function openMail(
  host: HTMLElement,
  mail: Mail,
  react?: (what: 'landed' | 'letter') => void,
  pace = 1,
): Promise<void> {
  const calm = isCalm();
  const envelope = document.createElement('button');
  envelope.type = 'button';
  envelope.className = 'envelope';
  envelope.setAttribute(
    'aria-label',
    `Envelope to ${mail.to.map((l) => l.trim()).join(', ')}. ${mail.reason}. Press to cut it open.`,
  );
  envelope.innerHTML = draw(mail);
  host.append(envelope);
  const part = (name: string) => envelope.querySelector(`.${name}`) as SVGElement;
  const slit = part('slit');

  sound.paper();
  if (!calm)
    envelope.animate(
      [
        { transform: 'translate(60vw,-30px) rotate(9deg)' },
        { transform: 'translate(-8px,0) rotate(-2deg)', offset: 0.75 },
        { transform: 'none' },
      ],
      { duration: 620, easing: 'cubic-bezier(.2,.9,.3,1)' },
    );
  setTimeout(
    () => {
      sound.thud();
      react?.('landed');
    },
    calm ? 0 : 460,
  );

  const hold = (ms: number) => wait(calm ? 0 : ms * pace);
  const move = (name: string, frames: Keyframe[], ms: number, easing = 'ease-in-out') => {
    return part(name).animate(frames, {
      duration: calm ? 1 : ms * pace,
      fill: 'forwards',
      easing,
    }).finished;
  };

  async function unfold() {
    envelope.classList.add('open');
    envelope.setAttribute('aria-label', 'The envelope is opening.');
    for (const name of ['cut-here', 'whole', 'slit']) part(name).remove();
    sound.cut();
    if (mail.wax) {
      sound.thud();
      sound.crack();
    }
    await hold(300);
    await move(
      'strip',
      [
        { transform: 'none', opacity: 1 },
        { transform: 'translate(70px,-130px) rotate(20deg)', opacity: 1, offset: 0.7 },
        { transform: 'translate(110px,-80px) rotate(42deg)', opacity: 0 },
      ],
      1050,
    );
    await hold(250);
    sound.slide();
    react?.('letter');
    await move('folded', [{ transform: 'none' }, { transform: 'translateY(-150px)' }], 1200);
    await hold(600);
    void move(
      'body',
      [
        { transform: 'none', opacity: 1 },
        { transform: 'translateY(330px) rotate(-6deg)', opacity: 1, offset: 0.8 },
        { transform: 'translateY(430px) rotate(-8deg)', opacity: 0 },
      ],
      850,
      'ease-in',
    );
    await move(
      'folded',
      [{ transform: 'translateY(-150px)' }, { transform: 'translateY(28px)' }],
      950,
    );
    await hold(200);
    sound.paper();
    envelope.remove();
  }

  return new Promise((done) => {
    let cut = 0;
    let snipped = 0;
    let opening = false;
    let drag: { x: number; cut: number } | null = null;
    let moved = false;

    const cutTo = (share: number) => {
      if (opening) return;
      cut = Math.max(cut, Math.min(1, share));
      slit.setAttribute('stroke-dashoffset', String(1 - cut));
      if (cut - snipped > 0.045) {
        snipped = cut;
        sound.snip();
      }
      if (cut < 0.97) return;
      opening = true;
      void unfold().then(done);
    };
    const cutAll = async () => {
      while (!opening) {
        cutTo(cut + 0.07);
        await wait(24);
      }
    };

    envelope.addEventListener('pointerdown', (e) => {
      sound.unlock();
      envelope.setPointerCapture(e.pointerId);
      moved = false;
      drag = { x: e.clientX, cut };
    });
    envelope.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const across = Math.abs(e.clientX - drag.x);
      moved ||= across >= 8;
      if (moved) cutTo(drag.cut + across / (envelope.offsetWidth * 0.7));
    });
    const letGo = () => {
      if (drag && moved && cut > 0.45) void cutAll();
      drag = null;
    };
    envelope.addEventListener('pointerup', letGo);
    envelope.addEventListener('pointercancel', letGo);
    // A press, Enter, Space and screen readers all arrive as a click. So does the end of a drag.
    envelope.addEventListener('click', () => {
      if (moved) {
        moved = false;
        return;
      }
      sound.unlock();
      if (!opening) void cutAll();
    });
  });
}
