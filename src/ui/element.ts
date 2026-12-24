/** A new element at the end of `parent`. */
export function make<T extends keyof HTMLElementTagNameMap>(
  tag: T,
  className: string,
  parent: HTMLElement,
  words = '',
): HTMLElementTagNameMap[T] {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = words;
  parent.append(element);
  return element;
}

export function button(parent: HTMLElement, label: string, press: () => void, className = '') {
  const b = make('button', className, parent, label);
  b.type = 'button';
  b.addEventListener('click', () => press());
  return b;
}
