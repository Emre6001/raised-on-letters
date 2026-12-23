export type Vowel = 'a' | 'e' | 'i' | 'o' | 'u';
export type Syllable = { vowel: Vowel; consonants: string };

/** Cuts text into sounds the voice can make. Rough on purpose: it only has to sound alive. */
export function syllables(text: string): Syllable[] {
  const plain = text.toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/\p{M}/gu, '');
  return (plain.match(/\p{L}+/gu) ?? []).flatMap((word) => {
    const spoken = word.replace(/y(?![aeiou])/g, 'i');
    const found = [...spoken.matchAll(/([^aeiou]*)([aeiou])[aeiou]*/g)].map((m) => ({
      vowel: m[2] as Vowel,
      consonants: m[1] ?? '',
    }));
    const tail = /[^aeiou]*$/.exec(spoken)?.[0] ?? '';
    const last = found.at(-1);
    if (!last) return [{ vowel: 'e' as const, consonants: tail }];
    last.consonants += tail;
    return found;
  });
}
