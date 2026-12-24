import re
from collections import Counter

letter = (
    "The boatkeeper keeps the boathouse. "
    "The housekeeper keeps the houseboat."
)
words = [list(w) for w in re.findall("[a-z]+", letter.lower())]

for step in range(11):
    pairs = Counter(p for w in words for p in zip(w, w[1:]))
    (a, b), times = pairs.most_common(1)[0]
    print(f"{a} + {b} -> {a + b}  ({times} times)")
    for w in words:
        for i in reversed(range(len(w) - 1)):
            if w[i:i + 2] == [a, b]:
                w[i:i + 2] = [a + b]

print(" ".join("|".join(w) for w in words))
