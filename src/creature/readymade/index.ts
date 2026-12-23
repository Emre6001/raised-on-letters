import type { FigureShape } from '../../engraving/stage';
import { oldCrate } from './old-crate';
import { pell } from './pell';
import { quarrel } from './quarrel';
import { tib } from './tib';

export type ReadymadeId = 'pell' | 'tib' | 'quarrel' | 'old-crate';

/** Ready-made creatures and how to draw each one. */
export const READYMADE: Record<ReadymadeId, () => FigureShape> = {
  pell,
  tib,
  quarrel,
  'old-crate': oldCrate,
};
