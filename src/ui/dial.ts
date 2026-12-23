export type Dial = {
  element: HTMLElement;
  value(): number;
  enable(on: boolean): void;
  wiggle(): void;
};

/** A slider with marks, like a ruler. `say` puts its value into words. */
export function createDial(o: {
  label: string;
  range: readonly [number, number];
  step: number;
  value: number;
  say(value: number): string;
  change(value: number): void;
}): Dial {
  const [low, high] = o.range;
  const element = document.createElement('label');
  element.className = 'dial';
  const name = document.createElement('span');
  name.textContent = o.label;
  const input = document.createElement('input');
  input.type = 'range';
  input.min = String(low);
  input.max = String(high);
  input.step = String(o.step);
  input.value = String(o.value);
  input.style.setProperty('--marks', String(Math.round((high - low) / o.step)));
  const shown = document.createElement('b');
  const show = () => {
    const words = o.say(input.valueAsNumber);
    shown.textContent = words;
    input.setAttribute('aria-valuetext', words);
  };
  input.addEventListener('input', () => {
    show();
    o.change(input.valueAsNumber);
  });
  show();
  element.append(name, shown, input);
  return {
    element,
    value: () => input.valueAsNumber,
    enable(on) {
      input.disabled = !on;
    },
    wiggle() {
      element.classList.remove('wiggle');
      void element.offsetWidth;
      element.classList.add('wiggle');
    },
  };
}
