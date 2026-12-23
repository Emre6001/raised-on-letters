import type { Hole } from '../rules/night2';

export type GapLetter = {
  element: HTMLElement;
  gaps: HTMLElement[];
  /** The word at a place, counted like the rules count. */
  at(index: number): HTMLElement;
  /** The word in front of a gap, where its rope starts. */
  anchor(gap: number): HTMLElement;
  write(gap: number, word: string, how?: 'right' | 'wrong' | 'stuck'): void;
  light(places: number[]): void;
  clear(): void;
};

/** A letter with words washed out of it. */
export function createGapLetter(
  host: HTMLElement,
  text: string,
  holes: readonly Hole[],
  label?: (before: string) => string,
): GapLetter {
  const element = document.createElement('div');
  element.className = 'sheet wet unfold';
  const places: HTMLElement[] = [];
  const gaps: HTMLElement[] = [];
  let sentence = true;
  const capital: boolean[] = [];
  for (const [token] of text.matchAll(/\[?[\p{L}'’]+\]?|[.!?]+|\s+/gu)) {
    if (/^\s/.test(token)) {
      element.append(' ');
      continue;
    }
    const isGap = token.startsWith('[');
    const word = document.createElement(isGap && label ? 'button' : 'span');
    word.className = isGap ? 'gap' : 'word';
    if (isGap) {
      if (label) {
        (word as HTMLButtonElement).type = 'button';
        word.setAttribute('aria-label', label(places.at(-1)?.textContent ?? ''));
      }
      word.style.minWidth = `${Math.max(2.6, (token.length - 2) * 0.52)}em`;
      capital.push(sentence);
      gaps.push(word);
    } else word.textContent = token;
    sentence = /^[.!?]/.test(token);
    places.push(word);
    element.append(word);
  }
  host.append(element);

  return {
    element,
    gaps,
    at: (index) => places[index] as HTMLElement,
    anchor: (gap) => places[(holes[gap]?.at ?? 1) - 1] as HTMLElement,
    write(gap, word, how) {
      const box = gaps[gap] as HTMLElement;
      box.textContent = capital[gap] ? word.charAt(0).toUpperCase() + word.slice(1) : word;
      box.className = `gap ${how ?? ''} ${word ? 'full' : ''}`.trim();
      if (word) box.removeAttribute('aria-label');
    },
    light(lit) {
      places.forEach((p, i) => {
        p.classList.toggle('lit', lit.includes(i));
      });
    },
    clear() {
      for (const box of gaps) {
        box.textContent = '';
        box.className = 'gap';
      }
    },
  };
}
