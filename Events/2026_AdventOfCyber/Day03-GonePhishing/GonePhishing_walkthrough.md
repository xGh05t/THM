# **Day 03: Gone Phishing**
Room: https://tryhackme.com/room/phishing-aoc2026-o2380uhfet

**Author:** xG//05t\
**Date:** December 3, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment. The Wareville inbox is a simulated mailbox inside the room and no real messages were sent or received.

> **Note:** Task 1 (`Home Alone in Wareville`) is story setup with no questions. Its content is summarized under Setting the Scene.

# **Setting the Scene**

On December 1st McSkidy wakes to an empty Wareville. No cars, no neighbours, no lights across the road. Her SOC wall at TBFC (`wareville.thm`) is lit with alerts for malicious traffic against the town's systems, and she is the only person left to answer them.

The day before, every resident received a personalized email from their employer offering a fully paid December off. Bank tellers, hospital staff and the police all believed it, packed, and left. Nobody broke a firewall or cracked a password. One convincing message emptied the town, and the only defender left is the one person who did not act on it.

# **Summary**

Day 03 is a phishing awareness room with no target machine. Task 2 covers why phishing works: it is social engineering aimed at people, driven by persuasion levers such as authority, a tempting offer and urgency. Task 3 covers the red flags a reader checks before acting: display name against real sender, lookalike domains, masked links (revealed with a `hover`), pressure to act now and generic greetings, with second channel verification for any unexpected request. Task 4 is The Verdict, a simulated Wareville inbox where each message is judged real or phishing. Clearing the pass threshold reveals the flag.

| Task | Question | Answer |
|---|---|---|
| 2: Why Phishing Works | Phishing tricks a person into acting rather than breaking into software. What is the general category of attack this makes it? | `social engineering` |
| 2: Why Phishing Works | The Wareville email pushes readers to act before the offer disappears. Which persuasion lever does that time pressure create? | `urgency` |
| 2: Why Phishing Works | The Google and Facebook fraud reached the staff who paid the invoices, never the security teams. Phishing therefore targets ______ rather than machines? | `people` |
| 3: Reading the Red Flags | On a desktop, what action lets you preview a link's true destination without clicking it? | `hover` |
| 3: Reading the Red Flags | An email's display name reads TBFC HR, but the real address ends in @wareviIle.thm with a capital I (I) where the lowercase l (l) should be used instead. What kind of deceptive domain is this? | `lookalike domain` |
| 3: Reading the Red Flags | You get an unexpected, urgent request that claims to be from your employer. Before acting, you should confirm it through a separate, known-good route. What is this route called? | `second channel` |
| 4: The Verdict | What is the flag the Wareville inbox reveals once you clear the pass threshold? | `THM{wareville_mcskidy_last_line_of_defense}` |

# **Attack Chain**

```
Pick the target                             every inbox in Wareville
          |
          v
Craft the lure                              "fully paid December off" from your employer
          |                                 authority + tempting offer + urgency
          v
Disguise the sender                         display name "TBFC HR", domain wareviIle.thm
          |
          v
Send at scale, personalized per recipient   each resident gets their own copy
          |
          v
Exploit the action                          residents comply and leave town
          |
          v
Cash out                                    unattended systems hit with malicious traffic
          |
          v
The Verdict: inbox triage                   THM{wareville_mcskidy_last_line_of_defense}
```

# **1. Why Phishing Works**

Phishing does not exploit software. It exploits the person reading the message and gets them to take the action for the attacker: click a link, enter a password, pay an invoice, open an attachment, or in Wareville's case leave town. That places it in the social engineering category.

The room's reference case is the invoice fraud against Google and Facebook. From 2013 to 2015 a man in Lithuania registered a Latvian company named to resemble a real hardware supplier both companies used, then sent invoices backed by forged contracts and counterfeit stamps. The invoices looked routine and accounts payable paid them, over $120 million in total. No security team was ever touched. The target was the staff who process invoices, which is the point of the third Task 2 question: phishing targets people rather than machines.

The Wareville email stacks three persuasion levers:

| Lever | How the Wareville email uses it |
|---|---|
| Authority | It appears to come from the recipient's own employer |
| Tempting offer | A fully paid December off |
| Urgency | Act before the offer disappears |

Urgency is the lever that shuts down verification. A reader who believes the offer expires soon acts before checking.

A phishing campaign follows a repeatable lifecycle: pick the target, craft the lure, send it at scale, exploit the click, cash out. The Attack Chain above maps Wareville onto it. Scale used to be a weakness for the attacker, because thousands of identical messages were easy to fingerprint and filter. AI generated variants remove that sameness, so each recipient gets a personalized, well written copy. Filters catch some of it and miss the rest, which leaves the reader as the last control.

**Task 2 Q1:** Phishing tricks a person into acting rather than breaking into software. What is the general category of attack this makes it? `social engineering`\
**Task 2 Q2:** The Wareville email pushes readers to act before the offer disappears. Which persuasion lever does that time pressure create? `urgency`\
**Task 2 Q3:** The Google and Facebook fraud reached the staff who paid the invoices, never the security teams. Phishing therefore targets ______ rather than machines? `people`

# **2. Reading the Red Flags**

The Task 3 case study is the 2016 credential phish against a US presidential campaign staffer. He received a fake Google security alert, the campaign help desk wrongly cleared it as legitimate, and he entered his password on a lookalike login page. The attackers took his mailbox and published his private Gmail messages. One fake alert and one wrong call from the help desk were enough.

The room's five red flags:

| # | Red flag | What to check |
|---|---|---|
| 1 | Display name vs real sender | The friendly name is free text. The address behind it is what matters |
| 2 | Lookalike domain | Swapped characters, added words, dropped letters |
| 3 | Masked link | Link text says one thing, the destination is another |
| 4 | Pressure to act now | Deadlines, threats, offers that expire |
| 5 | Generic greeting | "Dear user" or "Dear customer" in place of a name |

Spelling and grammar are no longer a reliable tell. AI writes clean prose, so a polished message proves nothing.

## **2.1 Hover Before You Click**

On a desktop, hovering over a link shows its real destination in the bottom corner of the browser or mail client without following it. On mobile, a long press previews the URL. If the displayed text reads `wareville.thm` and the hover shows another host, the link is masked.

**Task 3 Q1:** On a desktop, what action lets you preview a link's true destination without clicking it? `hover`

## **2.2 Lookalike Domains**

The fake TBFC HR email in the question uses `wareviIle.thm`, a capital `I` in place of the second lowercase `l`. In most sans serif fonts the two glyphs render identically, so the domain reads correctly at a glance. A byte dump of both spellings shows the single changed character:

```bash
for d in wareville.thm wareviIle.thm; do printf '%s' "$d" | od -An -tx1; done
```

```
 77 61 72 65 76 69 6c 6c 65 2e 74 68 6d
 77 61 72 65 76 69 49 6c 65 2e 74 68 6d
```

Byte 7 is `0x6c` (`l`) in the real domain and `0x49` (`I`) in the lookalike. The other lookalike patterns the room lists are added words (`wareville-hr.thm`, `tbfc-wareville.thm`) and dropped letters (`warevile.thm`). All three register as a separate domain the attacker controls, with its own mail records, so the message passes delivery checks for that domain.

**Task 3 Q2:** An email's display name reads TBFC HR, but the real address ends in @wareviIle.thm with a capital I (I) where the lowercase l (l) should be used instead. What kind of deceptive domain is this? `lookalike domain`

## **2.3 Second Channel Verification**

An unexpected, urgent request from an employer, a bank or IT gets confirmed through a separate route that is already known to be good: the phone number on the company directory, a direct message to the person in an existing chat, or walking over to their desk. The contact details inside the suspicious message are part of the lure and do not count. A single phone call to TBFC HR through the directory would have exposed the December offer before anyone packed.

**Task 3 Q3:** You get an unexpected, urgent request that claims to be from your employer. Before acting, you should confirm it through a separate, known-good route. What is this route called? `second channel`

# **3. The Verdict**

The View Site button opens the Wareville inbox. Each message gets the Task 3 checks and a verdict of real or phishing. After every answer the inbox shows the red flags present and explains the verdict, so a wrong call costs nothing beyond the score.

The inbox includes messages built to break shortcut rules:

> **Note:** An alarming or urgent tone does not make a message phishing, and a polished one does not make it real. A legitimate security notice can be alarming. A phish can come from a real, correctly spelled address when that account has been compromised. Judge the sender address and the link destination, not the tone.

The triage order used for each message:

1. Read the real sender address behind the display name.
2. Check the sender domain character by character for lookalike swaps, added words or dropped letters.
3. Hover every link and compare the destination with the link text and the claimed sender.
4. Weigh the request: unexpected, urgent, asking for credentials, payment or an attachment open.
5. If anything fails, report it and confirm through a second channel before acting.

The room does not state the pass threshold or how scoring works. Clearing it displays the flag on screen.

**Task 4 Q1:** What is the flag the Wareville inbox reveals once you clear the pass threshold? `THM{wareville_mcskidy_last_line_of_defense}`

> **Note:** The room points to Phishing Basics, Phishing Analysis Fundamentals and Phishing Emails in Action on TryHackMe for further work on header analysis and attachment triage.
