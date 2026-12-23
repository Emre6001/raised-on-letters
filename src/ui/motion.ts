export const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** True when the player asked their device for less motion. */
export const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
