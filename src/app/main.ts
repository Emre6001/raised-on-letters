import '../ui/ui.css';
import { play } from './flow';

/** Reading the property itself throws where storage is blocked. */
const storage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

void play(document.getElementById('game') as HTMLElement, storage());
