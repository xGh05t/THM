# **Day 13: Neighbourhood Watch**
Room: https://tryhackme.com/room/socfundamentals-aoc2026-ta70kvk9k1

**Author:** xG//05t\
**Date:** December 14, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment, in the room's simulated Wareville Watch SOC console.

> **Note:** There is no target VM and no tooling for this room. Everything happens in the in-browser Wareville Watch console. Day 13 is a blue team room: the work is triage and hand-off, not exploitation.

# **The Story**

Wareville loses power. McSkidy's Security Operations Centre stays up on its backup generator, and her screens show the bank, hospital and school all going silent at once. The only thing still talking is the Grid Training Centre, which has thrown a single alert.

McSkidy cannot visit every machine in town, and she does not have to. Every device, application and security tool writes records of what it does, and the SOC pulls those records into one place. From one desk, one analyst can watch the whole town. Tonight she has to decide whether the grid alert is noise or the start of something bigger.

The room's learning objectives:

1. Explain what a Security Operations Centre (SOC) does.
2. Describe how a SIEM collects logs from across a network and turns them into alerts.
3. Recognise host and network log sources.
4. Describe the difference between an event, a log, an alert and an incident.
5. Identify the source and destination in a simple network record.
6. Weigh an alert against its supporting context.
7. Decide when suspicious activity should be escalated, and write a clear hand-off.

# **Summary**

Day 13 is an introduction to SOC work. The room walks from a single network record, through how a SIEM turns raw logs into alerts, to triaging two alerts in the Wareville Watch console. The first alert, `Generator controller accessed`, matched the generator's maintenance schedule exactly and was closed as expected activity. The second, `Grid controller heartbeat lost` on `GRID-TRAIN-01`, did not hold up against context. The timeline showed the controller making three connections to `10.10.24.19`, a destination missing from its approved list, one minute before its heartbeat stopped. That combination was escalated for investigation and handed off as a lead, with no claim about who caused it. Completing the patrol revealed the flag `THM{EV1DENCE_B4_CL41MS}`.

| Task | Question | Answer |
|---|---|---|
| 1: The Town Goes Dark | Which device started the normal connection? | `SCHOOL-LAPTOP-03` |
| 1: The Town Goes Dark | Where was the connection going? | `school.wareville.local` |
| 2: How a SIEM Works | What is the platform that collects logs from across the network and applies detection rules to them? | `SIEM` |
| 2: How a SIEM Works | Logs that come from a device itself, such as a laptop or server, are which kind of log source? | `host` |
| 2: How a SIEM Works | What does a SIEM apply to the collected logs to decide what needs a person's attention? | `detection rules` |
| 2: How a SIEM Works | What do we call a stored record of one or more events? | `log` |
| 3: From Events to Alerts | Before any detection rule matches it, what do we call the single generator controller access at 08:05? | `event` |
| 3: From Events to Alerts | Which document does McSkidy check against the 08:05 generator alert? | `maintenance schedule` |
| 3: From Events to Alerts | Does an alert alone confirm that an incident has happened? | `No` |
| 4: Investigating the Blackout | Which destination was not approved for GRID-TRAIN-01? | `10.10.24.19` |
| 4: Investigating the Blackout | What does the Result column say for the 08:14 grid controller entry? | `The controller heartbeat stopped` |
| 4: Investigating the Blackout | After pinning the two timeline entries, which action should McSkidy choose? | `Escalate for investigation` |
| 5: From Lead to Hand-off | What does McSkidy call the grid activity at this stage? | `lead` |
| 5: From Lead to Hand-off | Does the evidence support naming who caused the grid activity? | `no` |
| 5: From Lead to Hand-off | What is the flag revealed on the case-closed screen? | `THM{EV1DENCE_B4_CL41MS}` |

# **Investigation Chain**

```
Alert fires                           Grid controller heartbeat lost
                                      GRID-TRAIN-01, raised 08:15
          |
          v
Build the timeline                    08:11 -> 08:14, earliest to latest
          |
          v
Compare against the approved list     updates.wareville.local
                                      soc.wareville.local
          |
          v
Find the outlier                      08:13 GRID-TRAIN-01 -> 10.10.24.19
                                      Allowed, three connections
          |
          v
Pin the evidence                      08:13 unapproved connections
                                      08:14 heartbeat stopped
          |
          v
Decide                                Escalate for investigation
          |
          v
Write the hand-off                    asset, observation, next action
                                      no attribution
          |
          v
Case closed                           THM{EV1DENCE_B4_CL41MS}
```

# **1. Reading a Network Record**

Every network record answers the same core questions: when it happened, who started it, where it was going and what the control did about it. Selecting Begin the patrol in Wareville Watch brings up the first record, a normal one:

```
Time:         08:02
Source:       SCHOOL-LAPTOP-03
Destination:  school.wareville.local
Action:       Allowed
```

| Field | Value | Meaning |
|---|---|---|
| `Time` | `08:02` | When the connection happened. Timelines are built by sorting on this field |
| `Source` | `SCHOOL-LAPTOP-03` | The device that started the connection |
| `Destination` | `school.wareville.local` | Where the connection was going |
| `Action` | `Allowed` | The decision made by whatever sat in the connection's path, here a firewall. A connection a rule stops shows `Blocked` |

A school laptop talking to the school server is exactly what that laptop is supposed to do. Reading source and destination correctly is the foundation for everything later in the room, because the grid alert comes down to one destination that does not belong.

**Task 1 Q1:** Which device started the normal connection? `SCHOOL-LAPTOP-03`

**Task 1 Q2:** Where was the connection going? `school.wareville.local`

# **2. How a SIEM Works**

A Security Information and Event Management (SIEM) system is the platform that makes one analyst at one desk possible. It runs a pipeline:

```
Log sources  ->  Collection  ->  Normalisation  ->  Detection rules  ->  Alerts  ->  Analyst
(hosts,          (agents,        (common field       (match patterns     (what needs
 network)         forwarders,     names: time,        across logs)        a person)
                  syslog)         source, dest)
```

An agent or forwarder on each device ships its logs to the SIEM, which lines them up in one common format and stores them together so they can be compared. The room calls this gathering step log collection, or ingestion.

Log sources split into two groups:

| Source type | Where the log comes from | Room examples | Real world examples |
|---|---|---|---|
| Host | The device itself, such as a laptop, workstation or server | `SCHOOL-LAPTOP-03` recording a sign-in, `BANK-SERVER-01` recording a file access | Windows Event Logs, Sysmon, Linux `auth.log`, application logs |
| Network | Equipment between devices that watches the traffic passing through | `TOWN-DNS-01` recording which addresses were looked up | Firewall, proxy and DNS logs, IDS alerts, NetFlow |

The two complement each other. Host logs say what happened on a machine. Network logs say what travelled between machines. Together they give a fuller picture than either one alone.

Collection on its own produces a very large pile of records. Detection rules turn that pile into a short list. The SIEM correlates the collected logs and runs rules across them. A rule describes activity worth a person's attention, such as a sensitive system being accessed, repeated failed sign-ins, or a device reaching a destination it should not. When a rule matches, the SIEM raises an alert.

**Task 2 Q1:** What is the platform that collects logs from across the network and applies detection rules to them? `SIEM`

**Task 2 Q2:** Logs that come from a device itself, such as a laptop or server, are which kind of log source? `host`

**Task 2 Q3:** What does a SIEM apply to the collected logs to decide what needs a person's attention? `detection rules`

**Task 2 Q4:** What do we call a stored record of one or more events? `log`

# **3. Event, Log, Alert, Incident**

These four words get used interchangeably outside a SOC. Inside one they mean different things, and the difference decides what an analyst is allowed to claim:

| Term | Definition | Generator example |
|---|---|---|
| Event | Something that happened on a system | The generator controller was accessed at `08:05` |
| Log | A stored record of one or more events | The SIEM's record of that access |
| Alert | A log that matched a detection rule and now needs a person's attention | `Generator controller accessed` |
| Incident | A confirmed security problem that needs a response | None. Context showed the access was planned |

The alert McSkidy saw:

```
Time:         08:05
Source:       MCSKIDY-SOC
Destination:  HOUSE-GENERATOR
Alert:        Generator controller accessed
```

The title sounds bad, but a title is only the name of the rule that fired. McSkidy checked it against the generator's maintenance schedule:

```
Daily generator status check: 08:05
```

The time, the source and the destination of the alert all match that planned check. The event is real and the rule was right to flag a sensitive action, but the context shows expected activity. In Wareville Watch the decision for this alert is `Expected activity`, and McSkidy records why she closed it. A closed alert with a stated reason is a real result: the next shift sees that it was looked at, what it was checked against and why it was not pursued.

**Task 3 Q1:** Before any detection rule matches it, what do we call the single generator controller access at 08:05? `event`

**Task 3 Q2:** Which document does McSkidy check against the 08:05 generator alert? `maintenance schedule`

**Task 3 Q3:** Does an alert alone confirm that an incident has happened? `No`

# **4. Investigating the Blackout**

The second alert arrived as the town lost power:

```
Alert:  Grid controller heartbeat lost
Asset:  GRID-TRAIN-01
Raised: 08:15
```

A heartbeat is a small, regular message that tells a monitoring system a device is still online. The missing heartbeat explains why the alert fired. It does not explain what happened to the controller. The timeline for `GRID-TRAIN-01`, read earliest to latest:

```
Time    Source          Destination               Result
08:11   GRID-TRAIN-01   updates.wareville.local   Allowed
08:12   TBFC-LAPTOP-07  GRID-TRAIN-01             Test account sign-in
08:13   GRID-TRAIN-01   10.10.24.19               Allowed (three connections)
08:14   GRID-TRAIN-01   soc.wareville.local       Controller stopped sending its heartbeat
```

Wareville Watch also lists the destinations the grid controller is approved to reach:

```
updates.wareville.local
soc.wareville.local
```

Walking the timeline row by row against that list:

| Time | Entry | Approved? | Read |
|---|---|---|---|
| `08:11` | Controller to `updates.wareville.local` | Yes | Routine update check |
| `08:12` | `TBFC-LAPTOP-07` signs in to the controller with a test account | Inbound sign-in, not an outbound destination | Context, not proof. A test account is used for checks and rehearsals, so a sign-in around planned maintenance is expected. The row shows no unapproved action and does not show who was at the laptop. It says where to look, and the decision rests on the other rows |
| `08:13` | Controller to `10.10.24.19`, three connections, allowed | No | The outlier. A bare IP address that is not on the approved list, and no record in the timeline ties it to either approved name |
| `08:14` | Controller to `soc.wareville.local`, heartbeat stops | Yes, destination is approved | The symptom that raised the alert |

**Task 4 Q1:** Which destination was not approved for GRID-TRAIN-01? `10.10.24.19`

**Task 4 Q2:** What does the Result column say for the 08:14 grid controller entry? `The controller heartbeat stopped`

`Allowed` on the `08:13` row is the trap. The firewall rule permitted the traffic, which only means nothing blocked it. Whether the traffic was expected is a separate question, and the approved destination list answers it: `10.10.24.19` is not on it.

In the console, the two entries pinned as evidence were `08:13` and `08:14`. Together they say something neither says alone: the controller made repeated connections to an unapproved address, and one minute later it went silent. The generator alert was closed because context explained it. Here context makes the alert look worse, not better.

Closing the alert would throw away a real lead. Declaring a confirmed attack would claim more than the evidence proves, because the records show unusual activity but not who caused it or why. Escalating is the measured call.

**Task 4 Q3:** After pinning the two timeline entries, which action should McSkidy choose? `Escalate for investigation`

# **5. The Hand-off**

Escalating does not end McSkidy's work. Shifts change and cases move between analysts, so she writes a hand-off that lets the next person pick up the case without redoing her triage. The room's three part note:

```
- The affected asset: GRID-TRAIN-01
- The useful observation: it contacted an unapproved destination three times before its heartbeat stopped
- The next action: escalate for further investigation
```

At this stage the grid activity is a lead. The evidence shows that an unapproved destination was contacted three times and that the heartbeat stopped straight afterwards. It does not yet show:

1. Who made the connection.
2. How they reached the controller.
3. What travelled across the connection.
4. Whether anything else was touched.

Until those are answered, the case is a strong lead and not a confirmed incident.

**Task 5 Q1:** What does McSkidy call the grid activity at this stage? `lead`

A good hand-off keeps what was observed separate from what was concluded. The observation is the evidence, stated plainly. The conclusion, meaning who did this and why, is not supported by the current evidence, so it stays out. The test account sign-in from `TBFC-LAPTOP-07` at `08:12` is tempting to connect, but it does not show who was at the laptop. Naming an attacker that cannot be proven would send the next analyst after the wrong lead, which is far harder to undo than leaving the field blank. The note also makes no claim that this activity caused the wider Wareville blackout, because that cause is not established.

**Task 5 Q2:** Does the evidence support naming who caused the grid activity? `no`

A fuller version of the same hand-off, written the way it would go into a ticket:

```
Asset:        GRID-TRAIN-01 (Grid Training Centre controller)
Alert:        Grid controller heartbeat lost, raised 08:15
Observed:     08:13  Three allowed connections to 10.10.24.19
                     (not on the controller's approved destination list)
              08:14  Controller stopped sending its heartbeat to soc.wareville.local
Context:      08:12  Test account sign-in to the controller from TBFC-LAPTOP-07
                     (recorded, not linked to the 08:13 activity)
Not claimed:  Responsible party, motive, or any link to the wider blackout
Next action:  Escalate for investigation. Identify what 10.10.24.19 is,
              review the controller's host logs for 08:12 to 08:14,
              confirm whether the test account sign-in was authorised
```

Submitting the hand-off in Wareville Watch finishes the patrol. The case-closed screen shows how the shift narrowed thousands of collected records down to one escalated alert, with the flag alongside the summary.

**Task 5 Q3:** What is the flag revealed on the case-closed screen? `THM{EV1DENCE_B4_CL41MS}`

# **6. Findings**

| Finding | Value | Source |
|---|---|---|
| Console | Wareville Watch | Room |
| Normal record | `SCHOOL-LAPTOP-03` to `school.wareville.local`, allowed, `08:02` | Task 1 |
| Alert 1 | `Generator controller accessed`, `MCSKIDY-SOC` to `HOUSE-GENERATOR`, `08:05` | Task 3 |
| Alert 1 context | Maintenance schedule: daily generator status check at `08:05` | Task 3 |
| Alert 1 outcome | Closed with the `Expected activity` decision, reason recorded | Task 3 |
| Alert 2 | `Grid controller heartbeat lost` on `GRID-TRAIN-01`, raised `08:15` | Task 4 |
| Approved destinations | `updates.wareville.local`, `soc.wareville.local` | Task 4 |
| Unapproved destination | `10.10.24.19`, three allowed connections at `08:13` | Task 4 Q1 |
| Symptom | Heartbeat to `soc.wareville.local` stopped at `08:14` | Task 4 Q2 |
| Additional context | Test account sign-in from `TBFC-LAPTOP-07` at `08:12`, treated as context only | Task 4 timeline |
| Pinned evidence | `08:13` and `08:14` entries | Task 4 Q3 |
| Alert 2 outcome | Escalate for investigation | Task 4 Q3 |
| Case status | Lead, no attribution | Task 5 Q1, Q2 |
| Flag | `THM{EV1DENCE_B4_CL41MS}` | Task 5 Q3 |

# **Epilogue**

Two alerts, two outcomes, and the difference between them was never in the alert titles. The generator alert sounded worse and turned out to be a scheduled check. The heartbeat alert sounded like a power problem and turned out to have an unapproved address sitting one minute before it. McSkidy closed one with a reason, escalated the other as a lead, and named nobody. Evidence before claims.
