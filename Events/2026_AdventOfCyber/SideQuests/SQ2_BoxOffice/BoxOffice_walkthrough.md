# **Side Quest 2: Box Office**
Room: https://tryhackme.com/room/sq2-box-office-4npjbgdt

**Author:** xG//05t\
**Date:** December 7, 2026\
**Event:** Advent of Cyber 2026 Side Quests (TryHackMe)\
**Category:** File Forensics\
**Difficulty:** Medium\
**Points:** 30

> **Disclaimer:** This walkthrough is for educational purposes only. All work took place offline on a Kali attack box against the single file provided by the room, `challenge-1794812965658.mp4`, downloaded from the task files into `~/Desktop/2026_AdventOfCyber/SideQuests/SQ2_BoxOffice`.

# **The Story**

## **Word Travels Fast**

By morning, the whole diner knew. Somebody had finally beaten the game, and the name on the relay was exactly the one Sheriff Hashley had always muttered about.

Then the TV over the counter cut out mid-forecast. Static, then a grin nobody in Cypher Creek needed introducing. The Bandit Yeti, broadcasting from the top of Mt. Ransommit, had a message for the five of you.

> “One careless click, and down you all fell,
> Now stuck on my mountain, and freezing as well.
> The trail to the top is a gate that I guard,
> And the key that you crave, I have hidden it hard.
> But I'm feeling quite festive, so here is your start:
> This humble little message is hiding a part.
> So look deep within, it's the game that we play.
> I'll see you up top, or not, either way.”

Hashley had already pulled a copy off the diner's feed. She slid it across the counter.

> **Sheriff Hashley:** "He's never sent one of these before. Means you got under his fur."

Whatever he's hiding, it's in that tape. Find it, and you're another 100m up the mountain.

# **Objectives**

1. The Yeti claims his message holds the key to the climb. Find it.
2. Recover his code and submit it to earn the provision.

# **Rules of Engagement**

| Rule | Detail |
|---|---|
| Scope | The Yeti's video message only, downloaded from the room's Download Task Files button |
| Target | None. There is no target machine |
| Flag format | `ABC-DEFGH`: three letters, a hyphen, five letters. Not `THM{...}` |
| Environment | The TryHackMe AttackBox is allowed. Getting the video onto it is up to the player |

# **Summary**

The MP4 ends in an oversized `free` atom that video players skip. It holds a riddle and a 64 byte ELF header written out as hex. Writing that header over the first 64 bytes of the video turns the whole file into an x86-64 executable. The program is a terminal Sokoban game: push crates A to D onto letter tiles in ascending order, and the tile row spells the code. A breadth first search over the level data stored in the binary finds the only valid arrangement, `BCA-BGHCD`.

| Question | Flag |
|---|---|
| Q1: What code was the Yeti hiding in his tape? | `BCA-BGHCD` |

# **Attack Chain**

```
Inspect file tail                           tail -c 8000 | strings -> riddle + 7f454c46... hex string
          |
          v
Patch the header                            xxd -r -p | dd conv=notrunc -> ELF 64-bit LSB executable
          |
          v
Run the game                                Sokoban, crates A-D onto letter tiles in ascending order
          |
          v
Solve and replay                            BFS over pushes -> BCABGHCD -> BCA-BGHCD
```

# **1. Finding the Message**

Appended data usually hides at the end of a file:

```bash
tail -c 8000 challenge-1794812965658.mp4 | strings -n 10 | head -20
```

```
A video I leave for the fools who ascend,
but films become fangs when the first bytes you bend.
Strike the head from the reel, sixty-four runes overwrite,
and the elf beneath wakes to greet you tonight.
7f454c4602010100000000000000000002003e0001000000163ed60000000000de3d960000000000000000000000000000000000400038000100000000000000
AWAVAUATUSL
D$`9l$,|,1
[]A\A]A^A_
u-;)>z75,?zzz/u z/4>5zzz(z(?)?.zzz+z+/3.A
&8GS\bdb\SG8&
cnyDOY}IT_
```

The hex string starts with `7f454c46`, which is `\x7fELF`. It is 128 hex characters, so 64 bytes: exactly the size of an ELF64 header. The riddle says what to do with it: "strike the head from the reel, sixty-four runes overwrite". The lines after it are compiled x86-64 code waiting for that header.

# **2. Waking the ELF**

`xxd -r -p` turns the hex text back into raw bytes, and `dd conv=notrunc` writes them over the start of a copy without truncating the rest of the file:

```bash
cp challenge-1794812965658.mp4 yeti.elf
grep -aoE '7f454c46[0-9a-f]+' yeti.elf | head -1 | xxd -r -p | dd of=yeti.elf conv=notrunc
file yeti.elf
```

```
0+1 records in
0+1 records out
64 bytes copied, 0.00366686 s, 17.5 kB/s
yeti.elf: ELF 64-bit LSB executable, x86-64, version 1 (SYSV), statically linked, no section header
```

`readelf -l yeti.elf` shows a single `LOAD` segment that maps the whole video at `0x400000`, with the entry point at `0xd63e16` inside the code hidden in the tail.

# **3. The Game**

```bash
chmod +x yeti.elf && ./yeti.elf
```

The rules are printed on screen:

1. Push crates A, B, C and D onto the letter tiles.
2. Their final positions must ascend from left to right: A leftmost, then B, then C, then D.
3. The flag is the tile row read left to right. A tile with a crate on it shows the crate's letter, and the rest keep their own.

Walls are drawn as grey cells and floor as black. Controls are `w` `a` `s` `d` or the arrow keys, `u` or `z` to undo, `r` to reset and `q` to quit.

# **4. Solving It**

The puzzle can be solved by hand with `u` to undo a bad push. `solve.py` is faster. It reads the level straight out of the binary, a 76 by 28 table at file offset `0x965176` with each byte XORed against `(11x + 29y + 0x37) & 0xff`, and runs a breadth first search over crate pushes:

```bash
cat > solve.py <<'EOF'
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
EOF
python3 solve.py
```

```
BCABGHCD waasaawwwdwddsdddddsdsaadwwaaaaawaasasdassddwdddwsaaasaawwwdwddsddwddsdssaaddwwwaaasaawaassassddwddsdwdddwwwaaasdwddsssaaawsdddwwwaasassaaasaawwwdwddsswwaassassddwddsdwdddwwwaasaadwdddsssaaaaawwddddaaaassddwsaawwddssaaasaawwddsdddwwaasasddsdwwwdassdddwwssaaawwddwdasaassdddww
```

The first field is the tile row and the second is the move string. Pasting the moves into the game puts crates A, B, C and D on tiles D, F, I and J:

![Box Office solved: the tile row reads BCA BGHCD](game_Solve.png)

*Figure 1: The solved board. The tile row reads `BCA BGHCD`.*

**Q1:** What code was the Yeti hiding in his tape? `BCA-BGHCD`

# **Epilogue**

The Yeti hid a whole program behind the last frame of a video and wrote the instructions for waking it in verse beside it. One header turned the tape into a binary, the binary gave up its own level data, and the level had only one way to the top. The trail up Mt. Ransommit is 100m shorter, and the Yeti's sign off, "See you in the next challenge. Or not...", says there is more mountain left.
