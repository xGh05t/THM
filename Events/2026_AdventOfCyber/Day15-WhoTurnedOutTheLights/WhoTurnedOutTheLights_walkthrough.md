# **Day 15: Who Turned Out the Lights?**
Room: https://tryhackme.com/room/networktrafficanalysis-aoc2026-f9nsphgbrg

**Author:** xG//05t\
**Date:** December 17, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment. The credentials and hosts below belong to the room's fictional Wareville network.

> **Note:** Day 15 is a Wireshark room. There is no command line and no exploitation. Both captures sit in the `artefacts` folder on the practice machine's desktop: `training.pcapng` for Task 3 and `blackout.pcapng` for Task 4. Double-click either one to open it in Wireshark.

# **The Story**

The lights are out across Wareville. The GET Bandits cut the power, and the only building still lit is McSkidy's SOC hall, running on a generator with a fuel gauge nobody wants to read. Right before the town went dark, the SOC recorded every message crossing the network and saved it to a packet capture.

The Bandits assume the dark hides them. McSkidy's plan is to read what they sent and follow it back to where they are working from. Taped to her monitor is an old sticky note from training with two lines on it: `http` and "follow the stream". She nearly throws it out. It turns out to be the whole investigation.

The room's learning objectives:

1. Explain what a packet is and what a packet capture contains.
2. Open a capture in Wireshark and read the packet list.
3. Use a display filter to cut a busy capture down to the traffic that matters.
4. Follow a single conversation and read exactly what was sent, including login credentials Wireshark decodes on the spot.
5. Spot an attacker's signature repeated across many packets.

# **Summary**

Day 15 teaches packet analysis in Wireshark and then uses it to reconstruct the blackout. Task 2 covers packets, IP addresses and PCAPs. Task 3 works the practice capture `training.pcapng`: the `http` display filter, the packet list columns, Follow HTTP Stream to read a page title (`welcome`), and the HTTP Basic Auth header on the staff login, where Wireshark decodes the accepted request's credentials as `townhall:gingerbread`. Task 4 applies the same steps to `blackout.pcapng`. Every attacker request carries the User-Agent `GET-Bandits/1.0`, the attacker authenticated to the Wareville Power Grid admin page with `gridops:black0ut`, and the request that killed the power was `/admin/blackout`. Following the streams turned up the flag `THM{gr1d_g03s_d4rk_1n_w4r3v1ll3}`.

| Task | Question | Answer |
|---|---|---|
| 2: What is Network Traffic | What do we call a single "envelope" of data sent across a network? | `packet` |
| 2: What is Network Traffic | What piece of information acts like the "from" and "to" address on that envelope? | `IP address` |
| 2: What is Network Traffic | What is the name for a saved recording of network traffic? (Four-letter term) | `PCAP` |
| 3: Getting Started With Wireshark | Which display filter shows only web (website) traffic? | `http` |
| 3: Getting Started With Wireshark | In the packet list, which column tells us which computer a packet was sent to? | `Destination` |
| 3: Getting Started With Wireshark | Using Follow HTTP Stream on the training file, what single word appears in the page title? | `welcome` |
| 3: Getting Started With Wireshark | The staff login page rejects one request and accepts the next. What credentials does the accepted request use to log in? | `townhall:gingerbread` |
| 4: Practical: Catching the GET Bandits | What User-Agent is the attacker using on their requests? | `GET-Bandits/1.0` |
| 4: Practical: Catching the GET Bandits | What page did the attacker request to cut the power? | `/admin/blackout` |
| 4: Practical: Catching the GET Bandits | What credentials did the attacker use to log into the Wareville Power Grid admin page? | `gridops:black0ut` |
| 4: Practical: Catching the GET Bandits | Following the streams, what flag did you find? | `THM{gr1d_g03s_d4rk_1n_w4r3v1ll3}` |

# **Attack Chain**

```
Tooling                               Attacker client identifies itself
                                      User-Agent: GET-Bandits/1.0
          |
          v
Initial Access                        HTTP Basic Auth to the Wareville
                                      Power Grid admin page over cleartext
                                      gridops:black0ut
          |
          v
Impact                                GET /admin/blackout
                                      Power cut across Wareville
          |
          v
Collection (SOC)                      Last minutes of traffic saved
                                      blackout.pcapng
          |
          v
Analysis                              Filter: http
                                      Signature: http.user_agent
                                      Creds: Authorization header decoded
          |
          v
Follow Stream                         Full conversation reconstructed
                                      THM{gr1d_g03s_d4rk_1n_w4r3v1ll3}
```

# **1. Packets, IP Addresses and PCAPs**

Nothing crosses a network in one piece. Data is broken into small chunks called packets, and each packet travels on its own. The room's analogy is an envelope: the contents are the data, and the outside carries a "from" and a "to" so the network knows where it came from and where it is going.

**Task 2 Q1:** What do we call a single "envelope" of data sent across a network? `packet`

Those two addresses are IP addresses. Every device on the network has one (the room's example is `10.87.45.2`), and every packet carries a source IP and a destination IP.

**Task 2 Q2:** What piece of information acts like the "from" and "to" address on that envelope? `IP address`

The room names three protocols that show up throughout the captures:

| Protocol | Job | What it looks like in a capture |
|---|---|---|
| TCP | Reliable delivery. Sets up a connection, numbers the packets, resends lost ones | Handshake packets (`SYN`, `SYN, ACK`, `ACK`) wrapped around every web conversation |
| HTTP | Web traffic. A client requests a page, a server responds | Readable requests like `GET /login` and responses like `200 OK` |
| DNS | Turns names into IP addresses | Queries for names such as `vaulthaxors.thm` |

HTTP is the one that matters here. It is plain text, so anything sent over it (pages, form data, login headers) is readable by anyone who records the traffic.

A packet capture is that recording: every packet seen on the wire during a window of time, saved to a file. The classic format is `.pcap`, and Wireshark's current default is `.pcapng`, which adds per-interface details and comments. Both files in this room are `.pcapng`.

**Task 2 Q3:** What is the name for a saved recording of network traffic? `PCAP`

# **2. Reading Wireshark**

Opening `artefacts/training.pcapng` gives the standard three pane layout:

| Pane | Position | Shows |
|---|---|---|
| Packet list | Top | One row per packet |
| Packet details | Bottom left | The selected packet broken into protocol layers, each one expandable |
| Packet bytes | Bottom right | The raw hex and ASCII of the selected packet |

The packet list columns:

| Column | Meaning |
|---|---|
| `No.` | Packet number in the capture |
| `Time` | Seconds since the first packet |
| `Source` | IP address that sent the packet |
| `Destination` | IP address the packet was sent to |
| `Protocol` | Highest protocol Wireshark recognized (`TCP`, `HTTP`, `DNS`) |
| `Info` | One line summary, such as `GET /login HTTP/1.1` |

**Task 3 Q2:** In the packet list, which column tells us which computer a packet was sent to? `Destination`

A real capture is mostly noise: TCP handshakes, acknowledgements, DNS lookups, background chatter. A display filter hides everything that does not match without deleting anything from the file. The filter bar sits above the packet list, turns green when the expression is valid and red when it is not, and applies on Enter. Typing `http` cuts the list down to web requests and responses only, which is the first line on McSkidy's sticky note.

**Task 3 Q1:** Which display filter shows only web (website) traffic? `http`

The filters used across this room:

| Filter | Shows |
|---|---|
| `http` | All HTTP traffic |
| `http.request` | Requests only, no responses |
| `http.request.uri == "/login"` | Requests to the login page |
| `http.request.uri contains "/admin"` | Any request under `/admin` |
| `http.authorization` | Requests that carry an `Authorization` header |
| `http.authbasic` | Requests where Wireshark decoded Basic Auth credentials |
| `http.response.code == 401` | Rejected authentication attempts |
| `http.user_agent contains "GET-Bandits"` | Every request sent by the attacker's client |
| `tcp.stream eq 3` | One whole TCP conversation (the stream index is shown in the TCP layer) |

# **3. Following the Stream**

A single packet holds a fragment of a conversation. Follow Stream stitches every packet in that TCP connection back together in order and shows the result as one transcript. With the `http` filter applied, right-click any request and choose **Follow > HTTP Stream**. Client data shows in red and server data in blue, and Wireshark swaps the display filter to `tcp.stream eq N` behind the scenes so the packet list only shows that conversation. Clear the filter or press **Back** to return to the full list.

This is the second line on the sticky note. In the training capture, the server's response holds the HTML page, and the page title sits inside its `<title>` tag.

**Task 3 Q3:** Using Follow HTTP Stream on the training file, what single word appears in the page title? `welcome`

# **4. Reading Credentials Off the Wire**

The staff login page in the training capture uses HTTP Basic Auth. The browser does not post a form. It sends the username and password inside a request header:

```
Authorization: Basic dG93bmhhbGw6Z2luZ2VyYnJlYWQ=
```

The value after `Basic` is `username:password` in base64. Base64 is encoding, not encryption. It exists to keep the header safe to transmit, and it reverses with no key. Wireshark decodes it automatically.

Filter on `http.request.uri == "/login"` to isolate the login attempts. The room states that the server rejects one attempt and accepts the next. Under the HTTP standard, a server answers bad Basic Auth credentials with `401 Unauthorized` and good ones with the page itself (`200 OK`), so the response that follows each request shows which attempt passed. Select the accepted request, then in the packet details pane:

```
Hypertext Transfer Protocol
  > Authorization: Basic dG93bmhhbGw6Z2luZ2VyYnJlYWQ=
      Credentials: townhall:gingerbread
```

The same decode from any Linux shell:

```
echo 'dG93bmhhbGw6Z2luZ2VyYnJlYWQ=' | base64 -d
townhall:gingerbread
```

**Task 3 Q4:** The staff login page rejects one request and accepts the next. What credentials does the accepted request use to log in? `townhall:gingerbread`

> **Note:** **Tools > Credentials** in Wireshark (3.1 and later) lists every login the dissectors recognized (HTTP, FTP, IMAP, POP and SMTP) with the packet number and username for each. The table does not print the password, so click the packet number to jump to it and read the `Credentials` line. It is the fastest way to sweep a large capture.

The room also introduces the `User-Agent` header in this task. Every HTTP request carries one, and it names the program that sent it. Browsers send a long `Mozilla/5.0 (...)` string, command line tools send their own name (`curl/8.5.0`, `python-requests/2.31.0`), and custom tooling sends whatever its author wrote. That header is what gives the GET Bandits away in Task 4.

# **5. Catching the GET Bandits**

Close the training file and open `artefacts/blackout.pcapng`. The process is the same as Task 3: filter, find the requests that stand out, read their headers, follow their streams.

## **5.1 The Signature**

With `http` applied, select any request and expand **Hypertext Transfer Protocol**. A browser announces itself with a long `Mozilla/5.0 (...)` string. The attacker's requests all carry the same short custom value:

```
User-Agent: GET-Bandits/1.0
```

The gang signed every request they sent. Filtering on it pulls their entire session out of the capture:

```
http.user_agent contains "GET-Bandits"
```

Right-clicking the `User-Agent` line in the details pane and choosing **Apply as Column** adds it to the packet list, which makes the attacker's rows obvious at a glance even with only the `http` filter applied.

**Task 4 Q1:** What User-Agent is the attacker using on their requests? `GET-Bandits/1.0`

## **5.2 The Blackout Request**

With the attacker's requests isolated, the `Info` column reads as their action log. They work against the admin area of the Wareville Power Grid page, and one request stands apart from the rest:

```
GET /admin/blackout HTTP/1.1
```

That is the request that switched off the town. The filter `http.request.uri contains "/admin"` shows the full set of admin pages they touched.

**Task 4 Q2:** What page did the attacker request to cut the power? `/admin/blackout`

## **5.3 The Admin Credentials**

The admin page sits behind the same Basic Auth as the Task 3 staff login, which means the attacker's credentials crossed the network in every authenticated request. Apply `http.authbasic` (or combine it with the signature, `http.user_agent contains "GET-Bandits" && http.authorization`), select an attacker request, and expand the header:

```
Hypertext Transfer Protocol
  > Authorization: Basic Z3JpZG9wczpibGFjazB1dA==
      Credentials: gridops:black0ut
```

```
echo 'Z3JpZG9wczpibGFjazB1dA==' | base64 -d
gridops:black0ut
```

**Task 4 Q3:** What credentials did the attacker use to log into the Wareville Power Grid admin page? `gridops:black0ut`

> **Note:** Basic Auth sends the credentials again with every request, not only at login. Over plain HTTP that puts `gridops:black0ut` on the wire once per admin request, readable by anyone recording, which is exactly what the SOC did.

## **5.4 The Flag**

Right-click the attacker's requests and **Follow > HTTP Stream** on each conversation. Reading the full transcripts end to end, request and response, turns up the flag in the stream content:

```
THM{gr1d_g03s_d4rk_1n_w4r3v1ll3}
```

**Task 4 Q4:** Following the streams, what flag did you find? `THM{gr1d_g03s_d4rk_1n_w4r3v1ll3}`

To find where the Bandits are operating from, read the `Source` column on any of the signature filtered requests. **Statistics > Conversations** (IPv4 tab) and **Statistics > Endpoints** group the capture by address and show which host carried the `GET-Bandits/1.0` traffic.

# **6. Findings**

| Finding | Value | Source |
|---|---|---|
| Practice capture | `artefacts/training.pcapng` | Task 3 |
| Incident capture | `artefacts/blackout.pcapng` | Task 4 |
| Training page title | `welcome` | Task 3 Q3 |
| Staff login credentials | `townhall` : `gingerbread` (`dG93bmhhbGw6Z2luZ2VyYnJlYWQ=`) | Task 3 Q4 |
| Attacker signature | `User-Agent: GET-Bandits/1.0` | Task 4 Q1 |
| Signature filter | `http.user_agent contains "GET-Bandits"` | Task 4 |
| Blackout request | `GET /admin/blackout` | Task 4 Q2 |
| Power Grid admin credentials | `gridops` : `black0ut` (`Z3JpZG9wczpibGFjazB1dA==`) | Task 4 Q3 |
| Auth mechanism | HTTP Basic Auth over cleartext HTTP | Tasks 3 and 4 |
| Flag | `THM{gr1d_g03s_d4rk_1n_w4r3v1ll3}` | Task 4 Q4 |

# **Epilogue**

The GET Bandits switched off a whole town with a handful of web requests, and every one of them carried their name in the `User-Agent` header and their password in base64. The dark hid nothing. Two lines on a coffee-stained sticky note, `http` and "follow the stream", were enough to pull their entire session out of the capture, from the admin login to the request that cut the power.
