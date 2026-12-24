from collections import Counter, defaultdict
from math import hypot, log

letters = """
The boats sailed on the river. The boats sailed on the sea.
The wind came from the sea. The ship sank in the sea.
We ate herring with butter. We ate bread with butter.
The soup was hot this evening. The soup was cold this evening.
The wind came from the ombe. The ship sank in the ombe.
""".lower().replace("\n", " ").split(".")

beside = defaultdict(Counter)
for words in map(str.split, letters):
    for i, word in enumerate(words):
        for o in words[max(i - 2, 0):i] + words[i + 1:i + 3]:
            beside[word][o] += 1
often = {w: sum(c.values()) for w, c in beside.items()}
every = sum(often.values())

def company(word):  # how surprising each neighbour is
    return {o: s for o, n in beside[word].items() if
            (s := log(n * every / often[word] / often[o])) > 0}

def alike(a, b):  # 1 is the same company, 0 is none
    a, b = company(a), company(b)
    dot = sum(a[w] * b[w] for w in a.keys() & b.keys())
    return dot / hypot(*a.values()) / hypot(*b.values())

for word in "ombe", "herring", "hot":
    near = [(alike(word, o), o) for o in beside if o != word]
    best = sorted(near, reverse=True)[:2]
    print(word, ", ".join(f"{o} {s:.2f}" for s, o in best))
