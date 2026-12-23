export type Swap = { drop: string | null; tear: string };

/** Hints get plainer when asked again: first a glance, then a nudge, then the answer. */
export function createHints() {
  let last = '';
  let asked = 0;
  return {
    next(swap: Swap): 'glance' | 'nudge' | 'show' {
      const key = `${swap.drop}/${swap.tear}`;
      if (key !== last) asked = 0;
      last = key;
      asked++;
      return asked === 1 ? 'glance' : asked === 2 ? 'nudge' : 'show';
    },
  };
}
