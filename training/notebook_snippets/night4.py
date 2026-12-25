from collections import Counter
from math import log

# Two scams, two adverts, two real ones: an email / its rewrite
mail = """
File is pending approval / Document Awaiting Your Approval
Your password has been reset / Your Key Holder Password Reset
pothole damage / Pothole Damage and Your Vehicle
What is cognitive reserve / What is mental flexibility
We're always here to help / We're sorry to see you go
Welcome to Login Desk / Welcome to Work Entrance
""".lower().strip().replace("\n", " / ").split(" / ")
trays = "danger", "junk", "deliver"

def sort(text, practice):  # every word it knows votes
    seen = [Counter() for _ in trays]
    for i in practice:
        seen[i // 4].update(set(mail[i].split()))
    every = seen[0] | seen[1] | seen[2]
    known = set(text.split()) & every.keys()
    low = [sum(c.values()) + 0.2 * len(every) for c in seen]
    votes = [round(sum(log((c[w] + 0.2) / n) for w in known), 2)
             for c, n in zip(seen, low)]
    return trays[votes.index(max(votes))], votes

def exam(size):  # 1 hides only the email, 2 its twin as well
    return sum(sort(mail[i], [j for j in range(12)
                              if j // size != i // size])[0]
               == trays[i // 4] for i in range(12))

print(*sort("please reset your password", range(12)))
print("with twins", exam(1), "of 12")
print("without twins", exam(2), "of 12")
