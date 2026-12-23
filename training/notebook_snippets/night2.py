import random
from collections import Counter, defaultdict

letters = """
All night the bell rings in the fog. Nobody rings the bell.
The ferry is late. The captain is in the soup shop again.
The fog is in the harbour and the harbour is in the fog.
I am in the boat. The boat is in the fog. Please send a lamp.
The tide is out and the boat is asleep in the mud.
My uncle is in the harbour. He is not in the boat.
""".lower().replace(".", " .").strip().split("\n")

context = 2  # how many words it looks back at
after = defaultdict(Counter)
for words in map(str.split, letters):
    for i in range(context, len(words)):
        after[tuple(words[i - context:i])][words[i]] += 1

for temperature in (0.1, 1.0, 2.0):
    seen = after["in", "the"]
    weights = [n ** (1 / temperature) for n in seen.values()]
    chances = [f"{w} {x / sum(weights):.0%}"
               for w, x in zip(seen, weights)]
    print(temperature, "in the:", ", ".join(chances))

random.seed(10)
line = ["the", "tide"]
while line[-1] != "." and len(line) < 14:
    seen = after[tuple(line[-context:])]
    line += random.choices(list(seen), seen.values())
print(" ".join(line))
