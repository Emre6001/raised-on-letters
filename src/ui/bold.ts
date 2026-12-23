/** A paragraph in which the words between ** are bold. */
export function bold(line: string): HTMLParagraphElement {
  const p = document.createElement('p');
  for (const [i, part] of line.split('**').entries()) {
    const b = document.createElement('b');
    b.textContent = part;
    p.append(i % 2 ? b : part);
  }
  return p;
}
