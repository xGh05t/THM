import sys
from collections import deque
d=open('yeti.elf','rb').read(); B=0x965176
G=[[chr(d[B+y*76+x]^((11*x+29*y+0x37)&0xff)) for x in range(76)] for y in range(28)]
cr={};T={}
for y in range(28):
  for x in range(76):
    c=G[y][x]
    if c=='@':P=(x,y)
    elif c.islower():cr[c]=(x,y)
    elif c.isupper():T[(x,y)]=c
W=lambda p:G[p[1]][p[0]]=='#'
D={'w':(0,-1),'s':(0,1),'a':(-1,0),'d':(1,0)}
live=set(T);q=deque(T)
while q:
  b=q.popleft()
  for dx,dy in D.values():
    n=(b[0]-dx,b[1]-dy);p=(b[0]-2*dx,b[1]-2*dy)
    if not W(n) and not W(p) and n not in live:live.add(n);q.append(n)
N=sorted(cr)
def reg(p,cs):
  s={p:None};q=deque([p])
  while q:
    c=q.popleft()
    for k,(dx,dy) in D.items():
      n=(c[0]+dx,c[1]+dy)
      if n not in s and not W(n) and n not in cs:s[n]=(c,k);q.append(n)
  return s
def path(s,t):
  o=[]
  while s[t]:t,k=s[t];o.append(k)
  return ''.join(reversed(o))
cs0=tuple(cr[n] for n in N);k0=(min(reg(P,cs0)),cs0)
prev={k0:None};pos={k0:P};q=deque([k0])
while q:
  k=q.popleft();cs=k[1];p=pos[k]
  if all(c in T for c in cs) and [c[0] for c in cs]==sorted(c[0] for c in cs):
    row={x:T[(x,y)] for x,y in T}
    for n,(x,y) in zip(N,cs):row[x]=n.upper()
    m=[];j=k
    while prev[j]:j,s=prev[j];m.append(s)
    print(''.join(row[x] for x in sorted(row)),''.join(reversed(m)));break
  r=reg(p,cs);S=set(cs)
  for i,c in enumerate(cs):
    for ch,(dx,dy) in D.items():
      st=(c[0]-dx,c[1]-dy);to=(c[0]+dx,c[1]+dy)
      if st not in r or W(to) or to in S or to not in live:continue
      n=list(cs);n[i]=to;n=tuple(n);nk=(min(reg(c,n)),n)
      if nk not in prev:prev[nk]=(k,path(r,st)+ch);pos[nk]=c;q.append(nk)
