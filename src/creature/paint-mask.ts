/** Paints with the browser's 2D canvas and keeps only where there is paint (0 to 255). */
export function paintMask(size: number, paint: (g: CanvasRenderingContext2D) => void): Uint8Array {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  paint(g);
  const { data } = g.getImageData(0, 0, size, size);
  return Uint8Array.from({ length: size * size }, (_, i) => data[i * 4 + 3] ?? 0);
}
