export type Fitted = { size: number; lines: string[] };
type Box = {
  width: number;
  /** The most lines there may be. */
  lines: number;
  /** The largest and the smallest size of the text. */
  from: number;
  to: number;
  measure(text: string, size: number): number;
};

/** What people see as one letter: an emoji is never cut in half. */
const letters = (text: string) => [...new Intl.Segmenter().segment(text)].map((s) => s.segment);

function wrap(text: string, size: number, { width, measure }: Box): string[] {
  const fits = (s: string) => measure(s, size) <= width;
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const longer = line ? `${line} ${word}` : word;
    if (fits(longer)) {
      line = longer;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    // Only a word that is wider than the whole box is broken
    if (fits(word)) line = word;
    else
      for (const letter of letters(word)) {
        if (!fits(line + letter)) {
          lines.push(line);
          line = '';
        }
        line += letter;
      }
  }
  return line ? [...lines, line] : lines;
}

/** Breaks a text into lines at the largest size that fits. What is still too long ends in "…". */
export function fitText(text: string, box: Box): Fitted {
  for (let size = box.from; ; size -= 2) {
    const last = size - 2 < box.to;
    const lines = wrap(text, size, box);
    if (lines.length <= box.lines) return { size, lines };
    if (!last) continue;
    const kept = lines.slice(0, box.lines);
    const end = letters(kept.pop() ?? '');
    while (end.length && box.measure(`${end.join('')}…`, size) > box.width) end.pop();
    return { size, lines: [...kept, `${end.join('').trimEnd()}…`] };
  }
}
