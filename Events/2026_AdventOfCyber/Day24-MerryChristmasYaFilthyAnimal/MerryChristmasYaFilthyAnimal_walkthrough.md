# **Day 24: Merry Christmas, Ya Filthy Animal**
Room: https://tryhackme.com/room/finalstand-aoc2026-3bt1fjyqaz

**Author:** xG//05t\
**Date:** December 27, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment, using the site opened from the room's `View Site` button, set in the fictional Wareville scenario.

> **Note:** Day 24 is a revision room. The showdown runs in the site opened with the green `View Site` button. The room randomises its questions, so a list of answers from one run will not line up with the next. This walkthrough covers the approach and gives a revision sheet for each level, built from the Day 01 to Day 23 walkthroughs. The sheets are study material, not a record of the questions asked.

# **The Story**

This is the final showdown. Full access to the power grid lets McSkidy and Echo storm the gates and come face to face with Techo. He is cornered, but he has four escape routes out of the power grid. McSkidy has to lock down every one of them before he slips away, and the lockdown runs on the knowledge gained over the last four weeks.

# **Summary**

Day 24 closes Advent of Cyber 2026 with a four level review. Each level is one of Techo's escape routes, and each one revises a week of the event. Locking down all four stops Techo, saves Wareville and returns the final flag, `THM{A0C_2026_C0mpl3t3}`.

| Task | Question | Answer |
|---|---|---|
| 1: The Final Stand | Defeat Techo and save Wareville! Once you do, you'll get a flag. Enter it here to finish AoC 2026! | `THM{A0C_2026_C0mpl3t3}` |

# **Attack Chain**

```
Open the Showdown                     View Site
          |
          v
Level 1: Escape Route 1               Week 1 revision
          |
          v
Level 2: Escape Route 2               Week 2 revision
          |
          v
Level 3: Escape Route 3               Week 3 revision
          |
          v
Level 4: Escape Route 4               Week 4 revision
          |
          v
Techo Defeated                        all four routes locked down
                                      THM{A0C_2026_C0mpl3t3}
```

# **1. The Approach**

1. Click the green `View Site` button to open the showdown.
2. Work through the four levels. Each one draws on a single week of the event.
3. For a question that does not come to mind, find the topic in the matching sheet below, then open that day's walkthrough for the detail.
4. Lock down all four routes and submit the flag.

> **Note:** The room names the week behind each level but not the days. The sheets below split the event by calendar week, Monday to Sunday, starting from Tuesday, December 1. That split is an inference. It agrees with the Day 20 story, which places itself in Week 3.

# **2. Level 1: Week 1 Revision**

Days 01 to 06 cover the fundamentals and the phishing campaign that emptied the town.

| Day | Topic | Key points |
|---|---|---|
| 01: Who's Home? | Windows accounts | The operating system tells hardware what to do. `Administrators` grants full control. `Event Viewer` shows the logs. Event ID `4624` is a successful logon and `4720` is an account creation |
| 02: Key Under the Mat | Password security | Reusing a leaked password across services is credential stuffing. `qwerty` is a keyboard walk pattern. Length matters most. A password manager leaves one master password to remember. MFA stops a stolen password from being enough |
| 03: Gone Phishing | Phishing | Social engineering aimed at people. Time pressure is the urgency lever. Hover over a link to preview its destination. Watch for lookalike domains and verify through a second channel |
| 04: /home Alone | Linux CLI | `cd` moves, `ls` lists, `cat` reads a file. Web content lives under `/var/www` |
| 05: Open House | OSINT | `robots.txt` tells crawlers which pages to skip, which also advertises them. `exiftool` and `pdfinfo` read file metadata |
| 06: hLLM Alone | LLM fundamentals | An LLM predicts the next token. Fluent output that is wrong is a hallucination. A sender domain one letter off the real one is typosquatting |

# **3. Level 2: Week 2 Revision**

Days 07 to 13 cover the web, the GET Bandits' attacks on it and the first look inside a SOC.

| Day | Topic | Key points |
|---|---|---|
| 07: Home (Page) Alone | Web basics | HTML is structure, CSS is style, JavaScript is interactivity. DNS resolves a name to an IP address. `GET` requests a page, `POST` submits data, `200` means success. The `User-Agent` header names the client |
| 08: Behind Every Door | Directory brute-forcing | A hidden page is an unlinked page. `gobuster dir` tries names from a wordlist, and `-x` appends file extensions |
| 09: Next Door Neighbour | IDOR | Changing `user_id` in the URL opens another user's record. Authentication asks who you are, authorisation asks what you may access. Encoding the ID is not a fix |
| 10: Let Myself In | SQL injection | `' OR 1=1 --` makes the condition true and `--` starts a comment that drops the password check. Parameterised queries prevent it |
| 11: Say the Magic Words | Direct prompt injection | The system prompt and user input share one context window. The attacker types the payload into the chat |
| 12: Last Cookie Standing | Race conditions | Concurrent requests pass the same check before the state updates, so timing is what makes it possible. The fault is in the backend's check then act logic |
| 13: Neighbourhood Watch | SOC fundamentals | A SIEM collects logs and applies detection rules. Logs from a device itself are host logs. An event is something that happened, a log records it, an alert is a rule match and an incident is confirmed. Weigh an alert against its context, then close or escalate it |

# **4. Level 3: Week 3 Revision**

Days 14 to 20 cover the blackout investigation and the switch from defence to offence.

| Day | Topic | Key points |
|---|---|---|
| 14: The Pickpocket | Malware | Short for malicious software. A trojan pretends to be safe. Spyware quietly watches and steals data, and an info stealer is the kind that takes saved browser passwords. The browser's key sits on the same computer. A password manager and MFA limit the damage |
| 15: Who Turned Out the Lights? | Network traffic | A packet is one unit of data, and IP addresses mark its source and destination. A PCAP is a saved recording. In Wireshark, filter on `http`, then follow the HTTP stream |
| 16: Footprints in the Snow | Log analysis | Many `Failed password` lines from one source mark a brute force. `Accepted password` from that source marks the compromise. `hydra` is the attacker's tool, and `auth.log` is the evidence |
| 17: Unwrap the Evidence | Digital forensics | Magic bytes identify a file. A JPEG starts with `FF D8 FF`. `exiftool` reads metadata and `binwalk` finds embedded files |
| 18: Homemade | Living off the land | LOLBins are trusted tools turned to attack, cataloged by the LOLBAS project. `IEX` runs a downloaded script in memory. Sysmon Event ID 1 is process creation, 3 is a network connection and 11 is file creation. `certutil` downloads, `schtasks` persists |
| 19: Battle Plan | Offensive fundamentals | Permission and scope come first. Prove impact with the smallest reversible action, restore, then stop. Gathering information before active testing is reconnaissance. The stop condition says when to end. In a finding, evidence is what was observed and a limitation is what was not tested |
| 20: Casing the Joint | Network scanning | `nmap` checks 1000 TCP ports by default, `-p-` checks all 65535, `-sV` detects versions and `-sU` scans UDP. A port knock opens a gated port |

# **5. Level 4: Week 4 Revision**

Days 21 to 23 cover the pursuit of Techo.

| Day | Topic | Key points |
|---|---|---|
| 21: Top of the Stairs | Linux privilege escalation | `root` is the account with UID 0. A SUID program runs with its owner's privileges. Moving from an ordinary account to admin is vertical escalation. `sudo --version` returned `1.9.15p5`, in range for CVE-2025-32463, a flaw in the `--chroot` option. `sudo` reads an attacker's `nsswitch.conf` and loads their library as root. Fixed in `1.9.17p1` |
| 22: Booby Trapped Invite | Indirect prompt injection | The system prompt holds the LLM's instructions. An indirect injection hides in content the LLM reads, such as a calendar event, and an ordinary request triggers it |
| 23: IAM Home Alone | AWS IAM | A role is assumed for a limited time. The trust policy says who may assume it, the permissions policy says what it can do. The chain ran from user to role to S3 to a second role to Lambda |

# **6. The Final Flag**

With all four escape routes locked down, Techo is defeated and the room awards the flag:

```
THM{A0C_2026_C0mpl3t3}
```

**Task 1 Q1:** Defeat Techo and save Wareville! Once you do, you'll get a flag. Enter it here to finish AoC 2026! `THM{A0C_2026_C0mpl3t3}`

# **7. Findings**

| Finding | Value | Source |
|---|---|---|
| Target | Techo, cornered at the power grid | Task 1 |
| Format | Four levels, one per week, randomised questions | Task 1 |
| Access | `View Site` | Task 1 |
| Flag | `THM{A0C_2026_C0mpl3t3}` | Task 1 Q1 |

# **Epilogue**

It started with one email that emptied a town and left McSkidy home alone. By Christmas Eve, one of the two GET Bandits she had been chasing stood beside her at the power grid. Techo had four ways out, and a month of lessons closed every one of them. Wareville is safe and Advent of Cyber 2026 is complete. Merry Christmas, ya filthy animal.
