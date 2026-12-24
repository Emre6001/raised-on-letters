import type { Place } from '../engraving/inks';
import type { Room } from '../ui/room';
import { type View, viewOf } from './harbour';

/** Opens a place that never moves. It is painted again when the page gets another width. */
export function openStill(room: Room, place: Place, paint: (v: View) => HTMLCanvasElement) {
  let width = innerWidth;
  const show = () => room.goTo(place, paint(viewOf(room.corner)));
  let later = 0;
  const resized = () => {
    clearTimeout(later);
    later = window.setTimeout(() => {
      // The address bar of a phone changes the height all the time
      if (width === innerWidth) return;
      width = innerWidth;
      show();
    }, 150);
  };
  addEventListener('resize', resized);
  show();
  return {
    destroy() {
      clearTimeout(later);
      removeEventListener('resize', resized);
    },
  };
}
export type Still = ReturnType<typeof openStill>;
