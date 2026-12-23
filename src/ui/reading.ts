const NOTICE_MS = 1000;
const MS_PER_LETTER = 60;

/** How long a message has to stay when the next one comes by itself: about 200 words a minute. */
export const readingTime = (text: string) => (text ? NOTICE_MS + text.length * MS_PER_LETTER : 0);
