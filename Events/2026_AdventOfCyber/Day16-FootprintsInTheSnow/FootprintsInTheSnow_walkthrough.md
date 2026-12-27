# **Day 16: Footprints in the Snow**
Room: https://tryhackme.com/room/loganalysis-aoc2026-84rlodr7fx

**Author:** xG//05t\
**Date:** December 17, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment. The hosts, accounts and addresses below belong to the room's fictional Wareville network.

> **Note:** Day 16 is a log analysis room. The work happens on the compromised server itself, reading its SSH authentication records. On Ubuntu those land in `/var/log/auth.log`, and `journalctl -u ssh` reads the same events from the systemd journal. Log lines shown below follow the standard OpenSSH format with the room's addresses and accounts filled in; `<port>`, `<pid>`, `<host>` and `<count>` mark values not recorded during the solve.

# **The Story**

The GET Bandits are back. This time they found a forgotten server hanging off Wareville's network and went after its login. McSkidy's SOC caught hundreds of failed logins from a machine nobody recognized, but the server fell before anyone could block the source.

Something on that box tells the Bandits' next move. Before anyone can trust it, McSkidy needs three answers: did the attacker actually get in, how did they do it, and which credentials did they walk away with. Every login attempt left a footprint in the authentication log, and the trail leads straight to the account that broke.

The room's learning objectives:

1. Understand what SSH is and how remote authentication works.
2. Learn how attackers perform password brute force attacks against SSH services.
3. Recognise brute force activity inside authentication logs.
4. Understand how to defend SSH servers against password attacks.

# **Summary**

Day 16 traces an SSH password brute force through Linux authentication logs. Task 2 covers SSH and Linux user identity, where `id` on the compromised host reports UID `1002`. Task 3 switches to the attacker's side and the standard tool for online password attacks, `hydra`. Task 4 works the logs on the compromised server. Hundreds of `Failed password` entries from a single source, `192.168.130.54`, confirm the brute force. The attacker targeted three accounts, `it-admin`, `it-backup` and `it-support`, and only `it-support` exists on the system; the other two log as `invalid user`. The first `Accepted password for it-support` entry from the attacking address marks the moment the password fell: `2026-07-28 10:27:29`.

| Task | Question | Answer |
|---|---|---|
| 2: Starting From the Basics | What UID number do you see after running the id command on the compromised host? | `1002` |
| 3: Threat Actor's Side | Which tool do attackers regularly use for brute-force attacks? | `hydra` |
| 4: Ready to Detect | Was the server actually under a brute-force attack? (Yea/Nay) | `Yea` |
| 4: Ready to Detect | Which IP address was used for the brute-force attack? | `192.168.130.54` |
| 4: Ready to Detect | Which users were targeted by the brute-force attack? (alphabetical) | `it-admin, it-backup, it-support` |
| 4: Ready to Detect | Which of the user accounts actually exists on the system? | `it-support` |
| 4: Ready to Detect | When was the active user's password first cracked during the brute-force attack? | `2026-07-28 10:27:29` |

# **Attack Chain**

```
Reconnaissance                        Forgotten server found on the
                                      Wareville network, SSH exposed
          |
          v
Credential Access (T1110.001)         hydra password guessing over SSH
                                      Source: 192.168.130.54
                                      Users: it-admin, it-backup, it-support
          |
          v
Initial Access (T1078, T1021.004)     Accepted password for it-support
                                      2026-07-28 10:27:29
          |
          v
Detection (SOC)                       /var/log/auth.log
                                      it-admin, it-backup -> Invalid user
                                      it-support -> Failed password, then
                                      Accepted password, same source IP
```

# **1. SSH and Linux Identity**

SSH (Secure Shell) is the standard way to get a remote shell on a Linux server. The client connects to the SSH daemon `sshd` on TCP port 22, the two sides negotiate an encrypted channel, and then the user authenticates. The two common methods are:

| Method | How it works | Brute force exposure |
|---|---|---|
| Password | User sends a password through the encrypted channel, `sshd` checks it against the local account | Every guess is a live attempt against the server |
| Public key | User proves possession of a private key matching an entry in `~/.ssh/authorized_keys` | No password to guess |

Every attempt, success or failure, gets logged by `sshd` through the system logger. That record is the whole basis of Task 4.

Once on the compromised host, `id` reports who the session belongs to: the numeric user ID (UID), the primary group ID (GID) and supplementary groups. Linux tracks accounts by these numbers, not by name. UID `0` is `root`, system service accounts sit below `1000`, and regular human accounts start at `1000` and count up as they are created.

```
id
```

The UID in the output is `1002`, inside the regular account range (`1000` and up) set by `UID_MIN` in `/etc/login.defs`.

**Task 2 Q1:** What UID number do you see after running the id command on the compromised host? `1002`

# **2. The Attacker's Side**

A password brute force against SSH is an online attack. The attacker has no hash to crack offline, so every guess goes to the live server and gets a pass or fail answer back. The tool of choice is `hydra`, which takes a list of usernames and a list of passwords and runs through the combinations in parallel threads.

The wordlist first. Kali ships `rockyou.txt` compressed at `/usr/share/wordlists/rockyou.txt.gz`; to pull a fresh copy:

```
wget https://github.com/brannondorsey/naive-hashcat/releases/download/data/rockyou.txt
```

A username list for the accounts the Bandits went after:

```
printf 'it-admin\nit-backup\nit-support\n' > users.txt
```

The attack itself:

```
hydra -L users.txt -P rockyou.txt -t 4 -f ssh://<target_ip>
```

| Flag | Meaning |
|---|---|
| `-L` | File of usernames (`-l` for a single name) |
| `-P` | File of passwords (`-p` for a single password) |
| `-t 4` | Parallel tasks. OpenSSH throttles concurrent unauthenticated connections, so low thread counts run cleaner against SSH |
| `-f` | Stop after the first valid pair |
| `ssh://` | Service module and target |

A hit prints as:

```
[22][ssh] host: <target_ip>   login: <user>   password: <password>
```

Every one of those guesses is a separate authentication attempt, and `sshd` writes each one to the log. That volume is what gives the attack away.

**Task 3 Q1:** Which tool do attackers regularly use for brute-force attacks? `hydra`

# **3. Reading the Authentication Log**

On Ubuntu, `sshd` events land in `/var/log/auth.log` (`/var/log/secure` on RHEL family systems). Reading it needs root or membership in the `adm` group:

```
sudo less /var/log/auth.log
```

Or from the journal:

```
sudo journalctl -u ssh --no-pager
```

The log lines that matter for a brute force:

| Event | Line format |
|---|---|
| Wrong password, real account | `Failed password for it-support from 192.168.130.54 port <port> ssh2` |
| Login attempt, account does not exist | `Invalid user it-admin from 192.168.130.54 port <port>` |
| Wrong password, account does not exist | `Failed password for invalid user it-admin from 192.168.130.54 port <port> ssh2` |
| Successful login | `Accepted password for it-support from 192.168.130.54 port <port> ssh2` |
| Session opened | `pam_unix(sshd:session): session opened for user it-support(uid=<uid>) by (uid=0)` |

Recent Ubuntu releases stamp each line in ISO 8601 (`2026-07-28T10:27:29.xxxxxx+00:00`), which is where the room's `YYYY-MM-DD HH:MM:SS` answer format comes from.

The pattern that signals a brute force: a burst of `Failed password` lines, all from one source, seconds apart, across one or more usernames. The pattern that signals a compromise: an `Accepted password` from that same source afterwards.

# **4. Tracing the Brute Force**

## **4.1 Was It a Brute Force**

Count the failures:

```
sudo grep "Failed password" /var/log/auth.log | wc -l
```

Hundreds of failures, packed into a short window, all against SSH. A person mistyping a password produces a handful. This volume only comes from a tool.

**Task 4 Q1:** Was the server actually under a brute-force attack? `Yea`

## **4.2 The Source**

Group the failures by source address:

```
sudo grep "Failed password" /var/log/auth.log \
  | grep -oE 'from [0-9]{1,3}(\.[0-9]{1,3}){3}' \
  | sort | uniq -c | sort -rn
```

One address carries the failures:

```
    <count> from 192.168.130.54
```

**Task 4 Q2:** Which IP address was used for the brute-force attack? `192.168.130.54`

## **4.3 The Targets**

Pull the username out of every failure from that source. The optional `invalid user ` prefix has to be skipped so nonexistent accounts are counted by name too:

```
sudo grep "Failed password" /var/log/auth.log \
  | grep "192.168.130.54" \
  | grep -oP 'Failed password for (invalid user )?\K\S+' \
  | sort | uniq -c
```

```
    <count> it-admin
    <count> it-backup
    <count> it-support
```

**Task 4 Q3:** Which users were targeted by the brute-force attack? `it-admin, it-backup, it-support`

## **4.4 The Real Account**

`sshd` tells on itself here. When a login names an account that does not exist, it logs `Invalid user`. When the account exists and only the password is wrong, it logs a plain `Failed password for <user>`. Splitting the two:

```
sudo grep "Invalid user" /var/log/auth.log | grep "192.168.130.54" \
  | awk '{for(i=1;i<=NF;i++) if($i=="user") print $(i+1)}' | sort -u
```

```
it-admin
it-backup
```

`it-support` never shows up as `Invalid user`. Confirming against the local account database:

```
getent passwd it-admin it-backup it-support
```

Only `it-support` returns an entry.

**Task 4 Q4:** Which of the user accounts actually exists on the system? `it-support`

> **Note:** The difference only shows on the server side. The SSH client gets the same `Permission denied` for a missing account and a wrong password, so `hydra` cannot tell the three names apart until one succeeds. The log can, which tells the defender that two of the three names were dead ends and the one that existed is the one that broke.

## **4.5 The Moment It Broke**

The first `Accepted password` for `it-support` from the attacking address is the point the brute force succeeded:

```
sudo grep "Accepted password for it-support" /var/log/auth.log \
  | grep "192.168.130.54" | head -n 1
```

```
2026-07-28T10:27:29.xxxxxx+00:00 <host> sshd[<pid>]: Accepted password for it-support from 192.168.130.54 port <port> ssh2
```

`head -n 1` matters. Once the password is known, every later login with it (the attacker coming back for an interactive session, for example) adds another `Accepted password` line from the same address. The question asks for the first one, the moment the guess landed.

**Task 4 Q5:** When was the active user's password first cracked during the brute-force attack? `2026-07-28 10:27:29`

To see what followed the successful login, read the lines after it and the login history for the account:

```
sudo grep -A5 "Accepted password for it-support from 192.168.130.54" /var/log/auth.log | head -n 6
last -i it-support
```

# **5. Defending SSH**

The room's fourth objective is defending SSH against password attacks. The standard controls, set in `/etc/ssh/sshd_config` or on the host:

| Control | Setting | Effect on a brute force |
|---|---|---|
| Key only authentication | `PasswordAuthentication no` | Removes the password to guess |
| No direct root login | `PermitRootLogin no` | Takes the highest value account off the table |
| Allowlist accounts | `AllowUsers` / `AllowGroups` | Only named accounts can authenticate at all |
| Fewer guesses per connection | `MaxAuthTries 3` | Caps password attempts per connection, so the tool has to open more connections, which slows it and adds noise |
| Automatic bans | `fail2ban` watching `auth.log` | Blocks a source after a set number of failures |
| Restrict exposure | Firewall or VPN in front of port 22 | A forgotten server on the open network is reachable only by approved hosts |
| Strong passwords and MFA | Password policy, `pam_google_authenticator` | Wordlist guesses fail even when passwords stay enabled |

After any change, check the config and reload:

```
sudo sshd -t && sudo systemctl reload ssh
```

# **6. Findings**

| Finding | Value | Source |
|---|---|---|
| Log source | `/var/log/auth.log` (`sshd`) | Task 4 |
| Session UID on compromised host | `1002` | Task 2 Q1 |
| Attack tool | `hydra` | Task 3 Q1 |
| Attack type | SSH password brute force (T1110.001) | Task 4 Q1 |
| Attacker source | `192.168.130.54` | Task 4 Q2 |
| Targeted accounts | `it-admin`, `it-backup`, `it-support` | Task 4 Q3 |
| Nonexistent accounts | `it-admin`, `it-backup` (`Invalid user`) | Task 4 Q4 |
| Valid, compromised account | `it-support` | Task 4 Q4 |
| First successful login | `2026-07-28 10:27:29` | Task 4 Q5 |

# **Epilogue**

The Bandits came in loud. Hundreds of guesses from one address, three usernames, two of which never existed, and `sshd` wrote down every one of them. The footprints ran in a straight line through the snow: `Failed password`, `Invalid user`, and finally `Accepted password for it-support from 192.168.130.54`. McSkidy now has the time the door opened, the account they used, and the machine they used it from.
