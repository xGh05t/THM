# **Day 02: Key Under the Mat**
Room: https://tryhackme.com/room/passwordsecurity-aoc2026-vo0cxhha12

**Author:** xG//05t\
**Date:** December 3, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment. The `rockyou.txt` lookups in this document were run offline against the public wordlist and touched no live system.

> **Note:** Task 1 (`Introduction`) is story setup with no questions. Its content is summarized under Setting the Scene.

# **Setting the Scene**

McSkidy's SOC dashboard lit up overnight, and one alert confirmed unauthorised access to SleighTrack, Wareville's gift tracking system. An attacker logged into multiple elf accounts and rerouted shipments for three regions. The compromised accounts shared one trait: trivially weak passwords.

| Elf | Password |
|---|---|
| `Frosty` | `snowflake123` |
| `Jingle` | `santa` |
| `Tinsel` | `wareville1` |

The incident is contained. Before the team writes password policy training for the elves, the objective is to establish why these passwords failed and what a strong password looks like.

# **Summary**

Day 02 is a password security room with no target machine. Tasks 2 through 4 cover how passwords fail, what makes one strong, and how to manage and protect them. Task 5 is PassSec, a browser game built by Elf Robin that runs three mini challenges from the attacker's side and then the defender's side, each awarding a flag.

The three elf passwords fail for three different reasons. `santa` is a single short dictionary word and sits at line 8,564 of `rockyou.txt`. `snowflake123` is a dictionary word with a predictable numeric suffix and sits at line 179,637. `wareville1` is absent from `rockyou.txt`, but it is the town name plus one digit, and a targeted wordlist built from the victim's context cracks it in ten guesses. The room's answers: reuse of a leaked password across services is credential stuffing, `qwerty` style passwords are keyboard walk patterns, length is the most important property of a password, and a password manager leaves the user one password to remember, the master password. MFA is the control that stops a stolen password from becoming a breach.

| Task | Question | Answer |
|---|---|---|
| 2: What Makes a Password Weak | Which attacker technique reuses the same leaked password across multiple services? | `Credential Stuffing` |
| 2: What Makes a Password Weak | What is the name of the error users make when they create passwords such as: qwerty, tyuiop? | `Keyboard walk pattern` |
| 3: A Password Nobody Can Guess | What is the most important best practice you should use in a password? | `Length` |
| 4: Managing and Protecting Passwords | What is the name of the password you can't forget when you are using a password manager? | `master password` |
| 5: Save Wareville Passwords | What is the flag for The Break-In challenge? | `THM{Ch3ckl1st_B34ts_H4ck3rs}` |
| 5: Save Wareville Passwords | What is the flag for The Stalker's Notebook challenge? | `THM{Y0ur_P0st5_4r3_Clu35}` |
| 5: Save Wareville Passwords | What is the flag for The Spare Key challenge? | `THM{MFA_St0ps_Br34ch3s}` |

# **Attack Chain**

```
Weak, guessable password                    santa, snowflake123, wareville1
          |
          v
Wordlist or targeted guess                  rockyou.txt hits 2 of 3; context list hits the 3rd
          |
          v
Password reused on other services           credential stuffing
          |
          v
Login to SleighTrack as the elf             shipment routes tampered
          |
          v
PassSec: The Break-In                       THM{Ch3ckl1st_B34ts_H4ck3rs}
PassSec: The Stalker's Notebook             THM{Y0ur_P0st5_4r3_Clu35}
PassSec: The Spare Key                      THM{MFA_St0ps_Br34ch3s}
```

# **1. What Makes a Password Weak**

A password is weak when an attacker can reach it in few guesses. That happens when it is short, when it is a dictionary word, when it follows a pattern people share (a word plus `123`, a capital first letter plus `!` at the end, `@` for `a`), when it is built from facts about the owner, or when it has already leaked.

Patterns are the core problem. Attackers do not guess at random. They guess in the order people choose, which is why a list of real leaked passwords cracks so many accounts. A keyboard walk such as `qwerty` or `tyuiop` looks random but follows the physical key layout, and every cracking wordlist carries them. `qwerty` is line 20 of `rockyou.txt`. `tyuiop`, the next run of keys on the same row, is line 21,565.

The attacker techniques that go after these weaknesses:

| Technique | What the attacker does |
|---|---|
| Brute force | Tries every combination in a character set up to a length |
| Dictionary attack | Tries words from a wordlist, often of real leaked passwords |
| Hybrid / rule-based | Mutates wordlist entries: append digits, capitalise, swap letters for symbols |
| Password spraying | Tries one or two common passwords against many accounts to stay under lockout thresholds |
| Credential stuffing | Replays username and password pairs leaked from one service against other services |

Credential stuffing works because people reuse passwords. A breach at a forum the elf signed up for years ago hands the attacker a working SleighTrack login if the password is the same.

Checked the three elf passwords against `rockyou.txt` offline. Pulled the wordlist first:

```bash
wget https://github.com/danielmiessler/SecLists/raw/master/Passwords/Leaked-Databases/rockyou.txt.tar.gz
tar -xzf rockyou.txt.tar.gz
wc -l rockyou.txt
```

```
14344391 rockyou.txt
```

```bash
for p in santa snowflake123 wareville1 qwerty tyuiop; do
  n=$(grep -naxF -m1 "$p" rockyou.txt | cut -d: -f1)
  echo "$p -> line ${n:-NOT FOUND}"
done
```

```
santa -> line 8564
snowflake123 -> line 179637
wareville1 -> line NOT FOUND
qwerty -> line 20
tyuiop -> line 21565
```

`santa` is in the first 0.06% of the list. `snowflake123` is in the first 1.3%. A plain dictionary attack takes both in seconds.

`wareville1` is the instructive one. A generic list misses it, but it is the victim's own town name plus one digit. An attacker who knows the target builds a context wordlist (town, company, product, pet, sports team) and mutates it. A hybrid attack that appends one digit to the single word `wareville` produces ten candidates, and `wareville1` is the second.

Command line equivalent (not run against any target):

```bash
echo wareville > context.txt
hashcat -m 0 -a 6 hashes.txt context.txt ?d
```

**Task 2 Q1:** Which attacker technique reuses the same leaked password across multiple services? `Credential Stuffing`\
**Task 2 Q2:** What is the name of the error users make when they create passwords such as: qwerty, tyuiop? `Keyboard walk pattern`

# **2. A Password Nobody Can Guess**

The number of passwords an attacker has to search grows exponentially with length, and only linearly with the size of the character set. Adding characters beats adding symbol requirements.

| Password policy | Keyspace |
|---|---|
| 8 characters, lowercase only | 26^8 = 2.09 x 10^11 |
| 8 characters, all 95 printable ASCII | 95^8 = 6.63 x 10^15 |
| 16 characters, lowercase only | 26^16 = 4.36 x 10^22 |
| 12 characters, all 95 printable ASCII | 95^12 = 5.40 x 10^23 |

Sixteen lowercase letters give a keyspace about 6.6 million times larger than eight characters drawn from the full keyboard. Length is also easier for people to produce than complexity. A passphrase of several random, unrelated words is long, memorable and hard to search. Using the 7,776 word Diceware list, four random words give 7776^4 = 3.66 x 10^15 combinations and six words give 7776^6 = 2.21 x 10^23, on par with a fully random 12 character password.

The keyspace numbers hold only if the words or characters are chosen at random. A song lyric, a famous quote or the user's own street name is a pattern, and patterns go back to the dictionary attack in Section 1.

**Task 3 Q1:** What is the most important best practice you should use in a password? `Length`

# **3. Managing and Protecting Passwords**

Long, random and unique for every service is more than anyone can remember across dozens of accounts. A password manager solves this. It generates a strong random password for each site, stores the vault encrypted, and fills credentials in. The user remembers one secret: the master password that unlocks the vault. That one password has to be long, unique and never reused, because it protects everything else.

Unique passwords per service shut down credential stuffing. A leak at one site exposes one password that works nowhere else.

Multi-factor authentication (MFA) adds a second proof that the attacker does not have: something you have (an authenticator app code, a hardware key) or something you are (a biometric), on top of something you know. A stolen or guessed password alone no longer logs in. Breach notification services such as Have I Been Pwned tell a user when an address or password has appeared in a known leak, which is the signal to rotate it.

**Task 4 Q1:** What is the name of the password you can't forget when you are using a password manager? `master password`

# **4. PassSec: Save Wareville Passwords**

Elf Robin's PassSec game works through password security in three mini challenges. Each one shows how an attacker uses a weak password habit and how a defender shuts it down, then awards a flag.

> **Note:** The room page was behind a TryHackMe bot check when this document was written, so the game's screens are not reproduced. The theme of each challenge below comes from its name and its flag text.

## **4.1 The Break-In**

The first challenge is direct password guessing against weak credentials of the `santa` and `snowflake123` type. The defence is a password strength checklist: minimum length, no dictionary words, no common patterns or keyboard walks, no personal information, and no reuse. A password that passes every item on the checklist holds up against the wordlist and rule attacks from Section 1.

**Task 5 Q1:** What is the flag for The Break-In challenge? `THM{Ch3ckl1st_B34ts_H4ck3rs}`

## **4.2 The Stalker's Notebook**

The second challenge is the `wareville1` problem. An attacker reads the target's public posts and profiles and notes names of pets, children and partners, birthdays, hometowns, favourite teams and anniversaries. Those details become a targeted wordlist, and passwords built from them fall to it even when they are absent from every public list. The defence is to keep personal facts out of passwords and to treat anything posted publicly as known to the attacker. Security questions answered with real public facts have the same weakness.

**Task 5 Q2:** What is the flag for The Stalker's Notebook challenge? `THM{Y0ur_P0st5_4r3_Clu35}`

## **4.3 The Spare Key**

The third challenge is the room title: a password is a key, and a weak or reused one is a key left under the mat. Once an attacker holds a valid password, through guessing, a targeted list or a credential stuffing replay, the password alone no longer protects the account. MFA is the control that breaks the chain. The attacker has the password and still fails the second factor.

**Task 5 Q3:** What is the flag for The Spare Key challenge? `THM{MFA_St0ps_Br34ch3s}`
