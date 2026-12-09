# **Day 09: Next Door Neighbour**
Room: https://tryhackme.com/room/idor-aoc2026-n8fbmwsa5v

**Author:** xG//05t\
**Date:** December 9, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment, against the room's target machine hosting the simulated Wareville Gazette subscriber portal.

> **Note:** The target IP (`10.65.177.211`) is assigned per deployment and will differ on each run. Work was done from Kali over the TryHackMe VPN, in `~/Desktop/2026_AdventOfCyber/Day09-NextDoorNeighbour/`. The whole attack runs in a browser address bar, so the AttackBox works the same way. Task 1 is the story and machine deployment, closed with the room's Completed button. Task 3 is theory with a "No answer needed" submission.

# **The Story**

McSkidy now knows who she is dealing with. The web focus, the endpoint by endpoint method, the sheer cheek of it: the GET Bandits. The next question is how much damage they have already done, and the Wareville Gazette's subscriber portal worries her most. Thousands of Wareville residents hold accounts there, with their names, addresses and payment details inside. McSkidy still has her own subscriber login, so instead of waiting to learn what the bandits took, she logs in as herself and tries the first thing they would have tried.

The room's learning objectives:

1. Understand what an IDOR is and why it happens.
2. Spot a number in a web address that you are allowed to change.
3. Read another user's private data by changing it.
4. Understand why hiding the number does not fix anything.

# **Summary**

Day 09 is an Insecure Direct Object Reference (IDOR) room. The Gazette portal stores each subscriber in a numbered slot and puts that number in the address bar as `account.php?user_id=<n>`. Logging in as `mcskidy` with `h0meAl0ne2026` lands on `user_id=54`. The portal checks that a visitor is logged in (authentication) but never checks that the requested account belongs to them (authorisation), so changing `54` to another subscriber's number returns that subscriber's name, address and private account notes. Accounts are numbered in creation order, so the lowest IDs usually belong to the people who built the system. Walking down to `user_id=1` opened the head of security's account, and the notes on it held the flag `THM{n3v3r_ch3ck3d_th3_t1ck3t}`. Task 3 covers why hiding the number does not fix the flaw: a Base64 encoded ID such as `NTQ=` decodes straight back to `54`, and random identifiers only make IDs harder to guess. The only fix is a server side ownership check on every request.

| Task | Question | Answer |
|---|---|---|
| 2: One Number Away | What is the name of the parameter in the address bar that decides which account is displayed? | `user_id` |
| 2: One Number Away | What flag is stored in the head of security's account notes? | `THM{n3v3r_ch3ck3d_th3_t1ck3t}` |
| 3: Hiding the Number Is Not a Fix | If you enjoyed this room, feel free to check out the IDOR room. | No answer needed |

# **Attack Chain**

```
Log in as a real subscriber                   mcskidy : h0meAl0ne2026
          |
          v
Read the address bar                          http://10.65.177.211/account.php?user_id=54
          |
          v
Identify the object reference                 parameter user_id, value 54 (McSkidy)
          |
          v
Change the number                             user_id=53 -> another subscriber's account
          |
          v
Enumerate toward the oldest accounts          user_id=52, 51, ... 2
          |
          v
Open the first account ever created           user_id=1 -> head of security
          |
          v
Read the private account notes                THM{n3v3r_ch3ck3d_th3_t1ck3t}
```

# **1. The Coat Check Problem**

The room frames IDOR as a hotel coat check. You hand over your coat, get ticket 42, and the coat goes on hook 42. A careful attendant checks that the person handing over ticket 42 is the person who left the coat. A careless one hands over whatever hangs on the hook you name. Ask for 43 and you walk out with a stranger's coat, without picking a lock or sneaking past anyone.

Web applications do the same thing. Records live in numbered slots, and the application often puts the slot number straight into the URL so it knows which record to fetch. That number is the coat check ticket. The vulnerability exists when the server fetches whatever number is asked for without checking that the record belongs to the requester. The URL is fully under the client's control, so the number is too.

# **2. Logging In as McSkidy**

Open the portal at `http://10.65.177.211` and sign in with the subscriber credentials the room provides:

```
Username:  mcskidy
Password:  h0meAl0ne2026
```

The portal lands on McSkidy's account page: her name, her subscription, her address, and the notes the Gazette keeps on her account. All of it is data she is entitled to see. The part that matters is the address bar:

```
http://10.65.177.211/account.php?user_id=54
```

Everything before the `?` selects the page (`account.php`). Everything after it is the query string, which tells the page what to show. Each instruction in the query string is a name and a value joined by `=`, called a parameter. Here the parameter name is `user_id` and the value is `54`, McSkidy's slot number.

The page does not show McSkidy's account because she signed in as McSkidy. It shows her account because the URL says `54`. The login and the record being displayed are not tied together anywhere.

**Task 2 Q1:** What is the name of the parameter in the address bar that decides which account is displayed? `user_id`

# **3. Changing One Number**

Click into the address bar, change `54` to a different number such as `53`, and press Enter:

```
http://10.65.177.211/account.php?user_id=53
```

A different subscriber's account page loads with their name, address and private notes. That is the whole exploit. No tool, no payload, nothing in the request that looks unusual in a log. The request is identical in shape to McSkidy's own, with one digit changed.

The flaw was present on the first request as well. When the browser asked for account `54`, the server returned it without confirming it belonged to the session. It happened to be hers, so nothing looked wrong. The missing check only becomes visible when the requested number belongs to someone else.

# **4. Walking Down to user_id=1**

Every subscriber sits behind one of these numbers, and nothing limits how many a single session can request. Accounts are created in order, so the smallest IDs are the oldest accounts. Those usually belong to the staff who set the platform up, which makes them the most valuable targets.

Working down the IDs from `54` and stopping at the first account ever created:

```
http://10.65.177.211/account.php?user_id=1
```

`user_id=1` belongs to the Gazette's own head of security. The account notes on that page hold the flag, along with a note about what has been happening in Wareville that the bandits would rather nobody read.

```
URL:     http://10.65.177.211/account.php?user_id=1
Owner:   Wareville Gazette head of security
Notes:   THM{n3v3r_ch3ck3d_th3_t1ck3t}
```

The flag text spells out the vulnerability: the portal never checked the ticket against the person holding it.

**Task 2 Q2:** What flag is stored in the head of security's account notes? `THM{n3v3r_ch3ck3d_th3_t1ck3t}`

## **4.1 Enumeration at Scale**

Trying every number in turn is enumeration. By hand it covers a few accounts. Scripted, it empties the whole subscriber table. This section goes beyond the room and was not run against the target. The account page sits behind a login, so the loop has to reuse the browser's session cookie. After logging in as `mcskidy`, copy the session cookie's name and value from the browser's developer tools (Storage or Application tab, Cookies) into the `COOKIE` variable:

```bash
mkdir -p ~/Desktop/2026_AdventOfCyber/Day09-NextDoorNeighbour/accounts
cd ~/Desktop/2026_AdventOfCyber/Day09-NextDoorNeighbour
COOKIE='<cookie name>=<cookie value>'
for id in $(seq 1 100); do
  curl -s -b "$COOKIE" "http://10.65.177.211/account.php?user_id=$id" -o "accounts/user_$id.html"
done
grep -l 'THM{' accounts/*.html
```

One authenticated session, one `GET` request per ID, every account saved to disk. The `grep` picks out any page carrying a flag. McSkidy sits at `54`, so the total number of accounts is unknown: raise the upper bound of `seq` until the pages stop returning account data. The room notes that a site with fifty thousand subscribers can be emptied in a couple of minutes this way, which is how real breaches of millions of customer records have happened. Burp Suite Intruder with a Numbers payload on `user_id` does the same job from a proxy.

# **5. Authentication Is Not Authorisation**

McSkidy logged in properly with her own password, so why could she read anyone's account? Two separate checks are needed when a client requests a resource:

| Check | Question it answers | Who answers it | Gazette portal |
|---|---|---|---|
| Authentication | Who are you? | The user, by logging in | Performed |
| Authorisation | Are you allowed to have this specific record? | The server, on every request | Skipped |

The portal confirms the session belongs to some logged in subscriber, then trusts `user_id` from the URL to decide what to return. Being logged in as any user is treated as permission to view every user. In McSkidy's words, they checked her ticket and never checked her face.

# **6. Hiding the Number Is Not a Fix**

When a developer learns their site has an IDOR, the tempting fix is to make the number harder to read. Task 3 walks through why that fails.

## **6.1 Encoding the ID**

The first attempt is usually a disguise. Instead of `user_id=54`, the site sends `user_id=NTQ=`. That looks opaque, but `NTQ=` is just `54` in Base64. Base64 rewrites data using a limited character set. It is an encoding, not encryption: no key, no secret, fully reversible by anyone with `base64 -d` or CyberChef.

```
$ echo -n NTQ= | base64 -d
54
$ echo -n 55 | base64
NTU=
$ echo -n 1 | base64
MQ==
```

Decode `NTQ=` to `54`, add one, encode `55` as `NTU=`, and enumeration carries on as before. Had the Gazette applied this disguise, the head of security's account would sit at `user_id=MQ==`. The lab portal itself uses plain integers. The room presents the encoded version as the fix a developer might try. The disguise costs an attacker about ten seconds. The `-n` on `echo` matters: without it the trailing newline gets encoded too and the value changes (`54\n` encodes to `NTQK`).

## **6.2 Random Identifiers**

The second attempt is better. Each account gets a long random identifier (a UUID, for example) instead of a sequential integer, so there is no next number to guess and blind enumeration stops working. It is worth doing, but it is still not a fix. An attacker who gets hold of a valid identifier some other way, from a shared link, a forwarded email, a log file, or another endpoint that leaks it, still receives that account. Guessing got harder. Asking did not.

## **6.3 What Actually Closes It**

The only thing that closes an IDOR is the server checking, on every request, that the requested record belongs to the authenticated session before it sends anything back. That check has to live on the server. Anything the browser is trusted to enforce, whether a hidden field, an encoded value or client side JavaScript, is under the attacker's control and can be ignored.

# **7. Findings**

| Finding | Value | Source |
|---|---|---|
| Target | `http://10.65.177.211` (Wareville Gazette subscriber portal) | Room |
| Subscriber credentials | `mcskidy` / `h0meAl0ne2026` | Room (Task 2) |
| Vulnerable endpoint | `/account.php` | Address bar after login |
| Object reference | `user_id` query parameter, sequential integer | Address bar |
| McSkidy's account | `user_id=54` | Account page after login |
| Flaw | Authenticated session, no ownership check on `user_id` | Changing `user_id` from `54` returns other subscribers' accounts |
| Exposed data | Name, address, subscription, private account notes | Other subscribers' `user_id` values |
| Oldest account | `user_id=1`, Gazette head of security | Enumeration |
| Flag | `THM{n3v3r_ch3ck3d_th3_t1ck3t}` | `user_id=1` account notes |
| Encoded ID variant | `NTQ=` = Base64 of `54`, reversible with `base64 -d` | Task 3 |

# **Epilogue**

One parameter, one digit, and every subscriber the Wareville Gazette has was readable by anyone with a login. McSkidy writes it up, sends it to the Gazette, and sits back with the flag she pulled out of the head of security's notes. She found the hole before the bandits finished with it, which should feel better than it does.

"If the portal was this easy," she says, "what about everything else in this town?"
