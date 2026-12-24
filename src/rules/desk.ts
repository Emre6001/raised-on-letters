/** What waits at the customs desk after Night 4. */
export const DESK_ITEMS = ['turkey', 'strict', 'own'] as const;
export type DeskItem = (typeof DESK_ITEMS)[number];
