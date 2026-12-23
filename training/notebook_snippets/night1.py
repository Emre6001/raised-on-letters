import re
from collections import Counter

letter = (
    "The lighthouse keeper is sleeping. "
    "Keep the light burning in the lighthouse. "
    "The night boat is waiting "
    "and the keeper is still sleeping."
)
words = [list(w) for w in re.findall("[a-z]+", letter.lower())]

for step in range(12):
    pairs = Counter(p for w in words for p in zip(w, w[1:]))
    (a, b), times = pairs.most_common(1)[0]
    print(f"{a} + {b} -> {a + b}  ({times} times)")
    for w in words:
        for i in reversed(range(len(w) - 1)):
            if w[i:i + 2] == [a, b]:
                w[i:i + 2] = [a + b]

print(" ".join("|".join(w) for w in words))
