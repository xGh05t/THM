# **Day 20: Casing the Joint**
Room: https://tryhackme.com/room/nmap-aoc2026-qd4d569xun

**Author:** xG//05t\
**Date:** December 21, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment. The hosts, addresses and accounts below belong to the room's fictional Wareville scenario.

> **Note:** Day 20 is a network scanning room worked from Kali against a single target, `10.66.177.248`. The target address changes with every deployment, so substitute your own. Tools used: `nmap`, `rustscan`, `curl`, `nc` and `knock`. The `knock` client ships in the `knockd` package (`sudo apt install knockd`).

# **The Story**

It is Week 3 and Wareville is dark. Techo has seized the town's power grid control server and locked down access, cutting electricity to thousands of homes right before the holidays. McSkidy and Echo are done playing defence.

The seized server is live on the network, and somewhere on it is a control channel: a hidden port the Bandits use to maintain access to the grid. Finding that channel is step one of the offensive. Before McSkidy can take the grid back, she has to case the joint.

The room's learning objectives:

1. Run a basic TCP port scan with `nmap` and interpret the results.
2. Use `-p-` to scan all 65535 TCP ports.
3. Detect service names and version strings with `-sV`.
4. Grab a raw service banner using netcat (`nc`).
5. Run a UDP scan with `nmap -sU` and understand why it behaves differently.
6. Perform a port knock sequence to open a gated TCP port.

# **Summary**

Day 20 maps the seized grid server and follows its own clues to a hidden port. A default `nmap` scan finds four open TCP ports: 22, 80, 3000 and 8080. The operations dashboard on port 80 carries an HTML comment pointing at a relay on UDP 40311. Version detection identifies port 8080 as `GridManager/1.6.1`, and a netcat connection to port 3000 returns the `Techo-Relay v3.1` banner with the first flag, `THM{b4nd1t_c0mms_l3ak3d}`. A UDP scan confirms 40311 is open and captures the beacon, which gives away the control channel (TCP 1225) and the knock sequence that opens it: 24, 12, 2026. Knocking those three ports in order opens 1225, and connecting to it returns the final flag, `THM{f0und_th3_w4y_1n}`.

| Task | Question | Answer |
|---|---|---|
| 2: A Knock Before Christmas | How many TCP ports were open on the initial nmap scan? | `4` |
| 2: A Knock Before Christmas | What version string does the service on port 8080 report? | `1.6.1` |
| 2: A Knock Before Christmas | What flag does the Techo-relay service on port 3000 reveal in its banner? | `THM{b4nd1t_c0mms_l3ak3d}` |
| 2: A Knock Before Christmas | What is the port-knock sequence broadcast by the Techo-relay on UDP 40311? | `24,12,2026` |
| 2: A Knock Before Christmas | Which TCP port opens after a successful knock? | `1225` |
| 2: A Knock Before Christmas | What is the final flag from the uncovered service? | `THM{f0und_th3_w4y_1n}` |

# **Attack Chain**

```
Default TCP Scan                      nmap 10.66.177.248
                                      Open: 22, 80, 3000, 8080
          |
          v
Web Recon (80/tcp)                    curl -s http://10.66.177.248
                                      HTML comment: relay broadcasting on UDP 40311
          |
          v
Version Detection (8080/tcp)          nmap -sV
                                      GridManager/1.6.1
          |
          v
Banner Grab (3000/tcp)                nc 10.66.177.248 3000
                                      Techo-Relay v3.1
                                      THM{b4nd1t_c0mms_l3ak3d}
          |
          v
UDP Scan (40311/udp)                  nmap -sU -sV -sC
                                      GRID RELAY BEACON
                                      Control channel: 1225, knock 24, 12, 2026
          |
          v
Port Knock                            knock -v 10.66.177.248 24 12 2026
                                      1225/tcp opens
          |
          v
Control Channel (1225/tcp)            nc 10.66.177.248 1225
                                      THM{f0und_th3_w4y_1n}
```

# **1. TCP Recon**

## **1.1 The Default TCP Scan**

```
nmap 10.66.177.248
```

```
Starting Nmap 7.991 ( https://nmap.org ) at 2026-12-21 17:44 -0500
Nmap scan report for 10.66.177.248
Host is up (0.031s latency).
Not shown: 996 closed tcp ports (reset)
PORT     STATE SERVICE
22/tcp   open  ssh
80/tcp   open  http
3000/tcp open  ppp
8080/tcp open  http-proxy

Nmap done: 1 IP address (1 host up) scanned in 7.92 seconds
```

Four ports are open. With no port option, `nmap` checks its 1000 most common TCP ports, which is where the 996 closed plus 4 open comes from. `(reset)` means the closed ports answered with a TCP RST.

The `SERVICE` column at this stage is a lookup by port number, not an identification. `ppp` on 3000 and `http-proxy` on 8080 are the names registered against those numbers in the `nmap-services` file. Working out what is running takes `-sV` or a direct connection.

**Task 2 Q1:** How many TCP ports were open on the initial nmap scan? `4`

## **1.2 Scanning All 65535 Ports**

The default scan leaves 64535 TCP ports unchecked. The `nmap` option for the full range is `-p-`:

```
nmap -p- 10.66.177.248
```

`rustscan` covers the same range faster. It sweeps all 65535 ports by default, then hands only the open ones to `nmap` for version detection (`-sV`) and default scripts (`-sC`):

```
rustscan -a 10.66.177.248 --ulimit 5000 -b 500 -- -sV -sC -oN joint.nmap
```

| Option | Function |
|---|---|
| `-a` | Target address |
| `--ulimit 5000` | Raises the open file limit so more sockets can be used at once |
| `-b 500` | Batch size: ports probed at the same time |
| `--` | Everything after this is passed to `nmap` |
| `-oN joint.nmap` | Saves normal `nmap` output to a file |

Results, trimmed to the port table:

```
PORT     STATE SERVICE       REASON         VERSION
22/tcp   open  ssh           syn-ack ttl 62 OpenSSH 9.6p1 Ubuntu 3ubuntu13.18 (Ubuntu Linux; protocol 2.0)
80/tcp   open  http          syn-ack ttl 62 nginx 1.24.0 (Ubuntu)
1225/tcp open  slinkysearch? syn-ack ttl 62
3000/tcp open  ppp?          syn-ack ttl 62
8080/tcp open  http-proxy    syn-ack ttl 62 GridManager/1.6.1
```

A trailing `?` means `nmap` got a response it could not match to a known service, so it fell back to the port number lookup. Both `slinkysearch?` and `ppp?` are custom services, and the script output captured the text of their banners, with some short words clipped.

> **Note:** This capture was taken at 18:08, after the knock in section 3 had already been performed, which is why 1225 shows as open. A full scan run before the knock is not expected to list it. The default scan in 1.1 could not have shown it in either state, because 1225 is not among the 1000 ports `nmap` checks by default.

## **1.3 The Operations Dashboard on Port 80**

```
curl -s http://10.66.177.248 | tee website.html
```

The page body, with the styling removed:

```
<h1>&#9889; Wareville Power Grid &mdash; Operations Dashboard &#9889;</h1>
<div class="board">
  <p class="off">[DOWN] Sector 1 — Residential North — OFFLINE</p>
  <p class="off">[DOWN] Sector 2 — Town Centre — OFFLINE</p>
  <p class="off">[DOWN] Sector 3 — Harbour &amp; Industrial — OFFLINE</p>
  <p class="warn">[!!]  Grid relay node — MAINTENANCE MODE</p>
  <p class="warn">[!!]  Control channel — RESTRICTED ACCESS</p>
</div>
<p class="tamper">// SYSTEM SEIZED BY THE GET BANDITS // lights out, Wareville //</p>
<p style="margin-top:20px; color:#aaa;">Wareville Power Grid Control &mdash; Authorised operators only.</p>
<!-- grid relay still broadcasting on UDP 40311, kill it later -->
```

The rendered page confirms that a control channel exists and that access to it is restricted. The useful line is the HTML comment, which a browser does not render: a relay is still broadcasting on UDP 40311. Reading the source with `curl` (or View Source) exposes it.

A TCP scan cannot see that port. TCP and UDP have separate port spaces, so UDP 40311 needs its own scan.

## **1.4 Service and Version Detection on Port 8080**

```
nmap -sV -p 8080 10.66.177.248
```

`-sV` sends probes to an open port and reads the replies to identify the service. The result was already captured by the `-sV -sC` run in 1.2:

```
8080/tcp open  http-proxy    syn-ack ttl 62 GridManager/1.6.1
| http-methods:
|_  Supported Methods: GET
|_http-title: GridManager 1.6.1
|_http-server-header: GridManager/1.6.1
```

The version appears in three places: the `VERSION` column, the HTTP `Server` header and the page title. The page itself is a static notice for the Wareville Power Grid management console that says to contact the grid operator to schedule maintenance.

**Task 2 Q2:** What version string does the service on port 8080 report? `1.6.1`

## **1.5 Banner Grabbing Port 3000**

`nmap` labels 3000 as `ppp?`, so connect to it and see what it says:

```
nc 10.66.177.248 3000
```

```
+--------------------------------------------------+
|                 Techo-Relay v3.1                 |
+--------------------------------------------------+
|  Crew-only comms daemon.  If you are reading     |
|  this, you are either one of us or you are       |
|  very much not supposed to be here.              |
|                                                  |
|  Credentials dumped from comms relay:            |
|  FLAG: THM{b4nd1t_c0mms_l3ak3d}                  |
|                                                  |
+--------------------------------------------------+
```

The service sends its banner as soon as the TCP connection opens, with no input and no authentication. That is also why `nmap` captured it under the `NULL` probe, which connects and listens without sending anything.

**Task 2 Q3:** What flag does the Techo-relay service on port 3000 reveal in its banner? `THM{b4nd1t_c0mms_l3ak3d}`

# **2. UDP Scanning the Grid Relay Beacon**

## **2.1 Why UDP Behaves Differently**

TCP opens with a handshake, so an open port answers a SYN with a SYN/ACK and a closed port answers with a RST. UDP has no handshake, and `nmap` has to infer the state from what comes back:

| Response | State reported |
|---|---|
| UDP reply from the service | `open` |
| No reply after retransmissions | `open\|filtered` |
| ICMP port unreachable (type 3, code 3) | `closed` |
| Other ICMP unreachable errors | `filtered` |

Silence is ambiguous: the service may have ignored the probe, or a firewall may have dropped it. Hosts also rate limit ICMP unreachable messages, which makes wide UDP scans slow. A known port number, such as the one leaked in the dashboard source, removes most of that cost.

## **2.2 Scanning Port 40311**

The comment names the port, so a targeted scan is enough. `-sU` needs root:

```
sudo nmap -sU -sV -sC -p 40311 10.66.177.248
```

The capture below comes from `rustscan` in UDP mode, which found 40311 without being told the port and passed it to `nmap`:

```
rustscan -a 10.66.177.248 --udp --ulimit 5000 -b 500 -- -Pn -sU -sV -sC -oN joint_UDP.nmap
```

```
PORT      STATE SERVICE REASON              VERSION
40311/udp open  unknown udp-response ttl 62
| fingerprint-strings:
|   DNSVersionBindReq, Help, NBTStat, ONCRPC_CALL, RPCCheck:
|     **** GRID RELAY BEACON ****
|     Wareville Power-Grid Relay Frequency 40311
|     have found the grid relay broadcast!
|     control channel is locked down.
|     open the control channel (port 1225),
|     knock in order: 24, 12, 2026
|_    **** END TRANSMISSION ****
```

The `udp-response` reason is a direct reply from the service, so the state is a confirmed `open`. The beacon returned the same message to five unrelated probes (DNS, NetBIOS, RPC and others), so it answers without checking what it was sent.

> **Note:** Both `-sV` and `-sC` matter here. `-sV` sends the extra probes and records the replies, and `-sC` prints the readable `fingerprint-strings` block. With `-sV` alone the beacon text only appears inside the raw `SF:` service fingerprint. `fingerprint-strings` skips strings shorter than four characters by default, so short words at the start of a line are dropped, which is why the beacon text reads as clipped.

The beacon gives up both halves of the lock: the hidden port (1225) and the sequence that opens it. The numbers are a date, 24/12/2026, and the port is 12/25: Christmas Eve opens Christmas Day.

**Task 2 Q4:** What is the port-knock sequence broadcast by the Techo-relay on UDP 40311? `24,12,2026`

# **3. Knocking on the Control Channel**

## **3.1 How Port Knocking Works**

Port knocking keeps a port shut until the server sees connection attempts to a set of other ports in the right order. The knocked ports do not need to be open; the server only has to see the packets arrive. Until the sequence lands, a scan does not report the gated port as open. MITRE ATT&CK tracks the technique as T1205.001 (Traffic Signaling: Port Knocking).

The weakness is that the sequence is the only secret. Here the Bandits' own relay hands it to anyone who sends a UDP packet.

## **3.2 Sending the Sequence**

```
knock -v 10.66.177.248 24 12 2026
```

```
hitting tcp 10.66.177.248:24
hitting tcp 10.66.177.248:12
hitting tcp 10.66.177.248:2026
```

`knock` sends TCP by default, and `-v` prints each hit. The output confirms the packets were sent, not that the sequence was accepted. The proof is whether 1225 now answers.

Without the `knock` client, `nmap` can send the same sequence:

```
for p in 24 12 2026; do nmap -Pn --max-retries 0 -p $p 10.66.177.248; done
```

`-Pn` skips host discovery and `--max-retries 0` stops repeat probes, so each port gets hit once and in order.

**Task 2 Q5:** Which TCP port opens after a successful knock? `1225`

## **3.3 The Way In**

```
nc 10.66.177.248 1225
```

```
+--------------------------------------------------+
|    *** TECHO'S RELAY UNLOCKED - ACCESS OK ***    |
|                                                  |
|   You found the way in.                          |
|   Techo did not expect anyone left               |
|   in town to come knocking.                      |
|                                                  |
|   Here is your proof of access:                  |
|   FLAG: THM{f0und_th3_w4y_1n}                    |
|                                                  |
|   Next stop: take back the grid.                 |
|         -- keep going, McSkidy                   |
+--------------------------------------------------+
```

**Task 2 Q6:** What is the final flag from the uncovered service? `THM{f0und_th3_w4y_1n}`

# **4. Findings**

| Finding | Value | Source |
|---|---|---|
| Target | `10.66.177.248`, Ubuntu Linux | Sections 1.1 and 1.2 |
| 22/tcp | OpenSSH 9.6p1 Ubuntu 3ubuntu13.18 | Section 1.2 |
| 80/tcp | nginx 1.24.0, Wareville Power Grid Operations Dashboard | Sections 1.2 and 1.3 |
| Leaked comment | `grid relay still broadcasting on UDP 40311, kill it later` | Section 1.3 |
| 8080/tcp | `GridManager/1.6.1` | Task 2 Q2 |
| 3000/tcp | `Techo-Relay v3.1`, unauthenticated banner | Task 2 Q3 |
| 40311/udp | Grid Relay Beacon, discloses the port and knock sequence | Task 2 Q4 |
| Knock sequence | `24,12,2026` (TCP) | Task 2 Q4 |
| Control channel | 1225/tcp, gated by the port knock | Task 2 Q5 |
| Flag 1 | `THM{b4nd1t_c0mms_l3ak3d}` | Task 2 Q3 |
| Flag 2 | `THM{f0und_th3_w4y_1n}` | Task 2 Q6 |

# **Epilogue**

Techo hid the control channel behind a port knock, then left the instructions lying around the building. A comment in the dashboard source named the relay, the relay named the port and the sequence, and three packets opened the door. No exploit was needed: every clue on the path was readable by anyone who asked. McSkidy has her way in on 1225, and the relay's own message sets the next objective: take back the grid.
