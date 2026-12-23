import json,re,random,math,os
from collections import Counter,defaultdict
d=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'harbour.json'),encoding='utf8'))
tok=lambda s:re.findall(r"[a-z']+|\.",s.lower())
S=[tok(x) for x in d['diet']]; V=sorted({w for s in S for w in s})
C={k:defaultdict(Counter) for k in range(1,5)}
for s in S:
    p=['^']*4+s
    for i in range(4,len(p)):
        for k in C: C[k][tuple(p[i-k:i])][p[i]]+=1
def guess(ctx,k):
    c=C[k].get(tuple(ctx[-k:]))
    if not c: return None
    m=max(c.values()); return sorted(w for w in c if c[w]==m)
print('words',sum(map(len,S)),'vocab',len(V))
for name in ('eaten','fresh'):
    raw=re.findall(r"\[?[a-z']+\]?|\.",d[name].lower());t=[w.strip('[]') for w in raw];g=[i for i,w in enumerate(raw) if w[0]=='['];p=['^']*4+t
    print(name,[t[i] for i in g])
    for k in range(1,5):
        print('  memory',k,sum(guess(p[:i+4],k)==[t[i]] for i in g),'of 5, stopped dead',sum(guess(p[:i+4],k) is None for i in g))
print('two-word clues that beat one-word clues:')
for a,c in sorted(C[2].items()):
    g=guess(a,2);h=guess(a,1)
    if len(g)==1 and h!=g and a[0]!='^' and g[0]!='.': print('  ',*a,'->',g[0],c[g[0]],'| one word says',h[:3])
def line(k,T,r,eps=.002,n=12):
    o=['^']*4;br=0
    while len(o)<n+4:
        c=C[k].get(tuple(o[-k:]),{});W=[(c.get(w,0)+eps)**(1/T) for w in V]
        w=r.choices(V,W)[0]
        if w=='.':
            if len(o)>6:break
            continue
        br+=C[1].get((o[-1],),{}).get(w,0)==0; o.append(w)
    return ' '.join(o[4:]),br
print('storm: % passing/ broken ropes')
for k in (1,2,3,4):
    row=[]
    for T in (.2,.4,.6,.8,1,1.3,1.6,2):
        ok=b=0
        for q in range(150):
            r=random.Random(q);L=[line(k,T,r) for _ in range(3)];B=sum(x[1] for x in L);b+=B
            sim=lambda x,y:len(set(x.split())&set(y.split()))/len(set(x.split())|set(y.split()))
            ok+=B<=2 and max(sim(L[0][0],L[1][0]),sim(L[0][0],L[2][0]),sim(L[1][0],L[2][0]))<.6
        row.append(f'{T}:{ok*100//150}%/{b/150:.1f}')
    print(k,' '.join(row))
for T in (.1,.2,.7,1.6): print(T,[line(2,T,random.Random(s))[0] for s in range(3)])
