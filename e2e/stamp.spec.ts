import { expect, type Page, test } from '@playwright/test';
import { atHarbour, press } from './hands';

type Look = {
  type: string;
  width: number;
  height: number;
  /** How many different colours it has. */
  colours: number;
  /** Pixels with ink on the bare paper beside the picture and the text. */
  spilled: number;
  /** A number that changes with the part where the name is written. */
  name: number;
};

/** Draws a stamp in the page and looks at its pixels. */
const look = (page: Page, name: string, line: string) =>
  page.evaluate(
    async ({ name, line }): Promise<Look> => {
      const load = (path: string) => import(/* @vite-ignore */ path);
      const { renderStamp, MARGIN } = await load('/src/app/stamp.ts');
      const { readymade } = await load('/src/creature/creature.ts');
      const blob: Blob = await renderStamp(readymade('pell', name, 'x'), line);
      const image = await createImageBitmap(blob);
      const g = new OffscreenCanvas(image.width, image.height).getContext('2d');
      if (!g) throw new Error('No canvas');
      g.drawImage(image, 0, 0);
      const read = (x: number, y: number, w: number, h: number) => g.getImageData(x, y, w, h).data;
      const all = read(0, 0, image.width, image.height);
      const colours = new Set<number>();
      for (let i = 0; i < all.length; i += 4 * 97)
        colours.add(((all[i] ?? 0) << 16) | ((all[i + 1] ?? 0) << 8) | (all[i + 2] ?? 0));
      let spilled = 0;
      for (const { x, y, w, h } of MARGIN) {
        const px = read(x, y, w, h);
        for (let i = 0; i < px.length; i += 4) if ((px[i] ?? 0) < 200) spilled++;
      }
      let sum = 0;
      read(120, 1180, 620, 110).forEach((v, i) => {
        sum = (sum * 31 + v * (i % 251)) % 1_000_000_007;
      });
      return {
        type: blob.type,
        width: image.width,
        height: image.height,
        colours: colours.size,
        spilled,
        name: sum,
      };
    },
    { name, line },
  );

test('the stamp is a picture of the right size, and nothing leaves its frame', async ({ page }) => {
  await page.goto('/');
  const plain = await look(page, 'Pell', 'the ferry is late');
  expect(plain).toMatchObject({ type: 'image/png', width: 1200, height: 1500, spilled: 0 });
  expect(plain.colours).toBeGreaterThan(50);
  const longest = 'the captain says the boathouse and the harbour and the lighthouse keepers';
  expect((await look(page, 'W'.repeat(20), longest)).spilled).toBe(0);
  expect((await look(page, 'Pell', 'w'.repeat(300))).spilled).toBe(0);
  const names = ['Şığöç İ', '🐘🐘', ''];
  const looks = await Promise.all(names.map((n) => look(page, n, 'a')));
  expect(new Set(looks.map((l) => l.name)).size, 'every name is drawn').toBe(3);
});

/** The page after Night 2. */
async function atTheEnd(page: Page) {
  await atHarbour(page, 3);
  await page.evaluate(() => {
    const key = 'raised-on-letters';
    const save = JSON.parse(localStorage[key]);
    localStorage[key] = JSON.stringify({ ...save, night: 'done', bestLine: 'the boat is late' });
  });
}

test('after Night 2 the old letter waits, and the stamp can be saved', async ({ page }) => {
  await atTheEnd(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined });
  });
  await page.reload();
  await expect(page.locator('.title .old-letter')).toBeVisible();
  await press(page, 'See your stamp');
  await expect(page.getByRole('img', { name: /the boat is late/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Share it' })).toHaveCount(0);
  const download = page.waitForEvent('download');
  await press(page, 'Save the picture');
  expect((await download).suggestedFilename()).toBe('raised-on-letters.png');
  await press(page, 'Close');
  await expect(page.getByRole('button', { name: 'See your stamp' })).toBeVisible();
});

test('where the device can share, it shares the picture', async ({ page }) => {
  await atTheEnd(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', {
      value: async ({ files }: { files: File[] }) => {
        document.title = `${files[0]?.name} ${files[0]?.type}`;
      },
    });
  });
  await page.reload();
  await press(page, 'See your stamp');
  await press(page, 'Share it');
  await expect(page).toHaveTitle('raised-on-letters.png image/png');
});
