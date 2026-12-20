# **Day 19: Battle Plan**
Room: https://tryhackme.com/room/offensivefundamentals-aoc2026-b9j7b9y7dh

**Author:** xG//05t\
**Date:** December 19, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment. The hosts, addresses and accounts below belong to the room's fictional Wareville scenario.

> **Note:** Day 19 is a methodology room with no virtual machine and no AttackBox. Click **View Site** to open the Operation Board in split view, where the signed brief stays pinned above every screen. On the briefing screen, select **Open the operation**. The board walks seven decisions (Authorise, Gather Information, Build the Path, Test the Path, Prove Impact Safely, Restore and Stop, Report), then a debrief and a scope check before the flag.

# **The Story**

McSkidy is certain the GET Bandits attacked Wareville, and on the surface the evidence agrees with her. Echo walks into the operations room, puts a single sheet of paper on the desk and asks her to read it before she decides anything.

"You attacked Wareville," McSkidy says. "We tested Wareville," Echo replies. The sheet is the signed brief from Wareville Council, and it is the whole difference between a security test and a crime. Technical ability grants no permission; only the system owner and a written scope do.

The GET Bandits signed the contract together, but Echo tells McSkidy that Techo broke it while the test was running. He cut the town's power and attacked systems the council never put in scope, residents' data among them, and Echo has been fighting him over it. "Every move I made stayed inside that scope, and Techo stopped respecting it."

The room's learning objectives:

1. Identify the goal, scope and stop condition in an assessment brief.
2. Build an attack path from evidence instead of guesses.
3. Use the smallest reversible action needed to prove risk, then restore and stop.

# **Summary**

Day 19 runs an authorised test end to end on the Operation Board. Task 1 is the signed brief: the goal is to test whether an approved account can interrupt the Grid Training Controller, `GRID-TRAIN-01` is the only target in scope, and the stop condition is proof recorded plus heartbeat restored. `WAREVILLE-GRID-PROD` and every resident, hospital, bank and school production system are out of scope. Task 2 sets out the six step method (confirm permission, define the goal, gather information, build and test a path, prove impact safely, restore, stop and report), with evidence deciding each next question. Task 3 builds the path from evidence: the supplied diagram and training portal reveal a grid-operator sign-in page, the `test-grid-operator` account signs in from `TBFC-LAPTOP-07`, and three harmless test signals reach the approved listener `10.10.24.19`. Task 4 pauses the simulated heartbeat, records the interruption at 08:14, restores the heartbeat inside 60 seconds and stops. Task 5 writes the five part finding, rejects the claim that the GET Bandits broke into production, blocks Techo's `OUT OF SCOPE` production grid card and closes the operation for the flag `THM{SC0PE_1S_THE_L1NE}`.

| Task | Question | Answer |
|---|---|---|
| 1: The Signed Brief | Which system is in scope for this assessment? | `GRID-TRAIN-01` |
| 1: The Signed Brief | Which part of the assessment brief tells the tester when to stop? | `stop condition` |
| 1: The Signed Brief | Halfway through the test, Echo spots a likely way into WAREVILLE-GRID-PROD. Does the brief permit testing it? (yes/no) | `No` |
| 2: The Attacker's Method | Which step of the method turns the brief into one precise question? | `define the goal` |
| 2: The Attacker's Method | What should decide the tester's next question? | `evidence` |
| 2: The Attacker's Method | Which step of the method is reconnaissance? | `gather information` |
| 3: Build the Attack Path | What do we call gathering information before active testing? | `reconnaissance` |
| 3: Build the Attack Path | Which approved account reaches the training controller? | `test-grid-operator` |
| 3: Build the Attack Path | Which destination receives the three harmless test signals? | `10.10.24.19` |
| 4: Prove the Risk, Then Stop | What was paused to prove the risk? | `heartbeat` |
| 4: Prove the Risk, Then Stop | What must the tester do immediately after the interruption is recorded? | `restore the heartbeat` |
| 4: Prove the Risk, Then Stop | Once the heartbeat is restored and the proof is recorded, the test must end. In The Signed Brief in Task 1, what two-word term names the rule that tells you when to stop testing? | `stop condition` |
| 5: Report What the Evidence Shows | Which part of a finding records what was directly observed? | `evidence` |
| 5: Report What the Evidence Shows | Which part of a finding records what the assessment did not test or prove? | `limitation` |
| 5: Report What the Evidence Shows | Under which scope label does Techo's production-grid card appear? | `out of scope` |
| 5: Report What the Evidence Shows | Finish the operation on the Operation Board. What is the flag revealed on the operation-closed screen? | `THM{SC0PE_1S_THE_L1NE}` |

# **Attack Chain**

```
Decision 1: Authorise                 Confirm permission: GRID-TRAIN-01 is the only
                                      target named in scope
          |
          v
Decision 2: Gather Information        Review supplied diagram and training portal
                                      -> grid-operator sign-in page
          |
          v
Decision 3: Build the Path            08:12  TBFC-LAPTOP-07 -> GRID-TRAIN-01
                                      Test account sign-in (test-grid-operator)
          |
          v
Decision 4: Test the Path             08:13  GRID-TRAIN-01 -> 10.10.24.19
                                      Allowed, repeated three times
          |
          v
Decision 5: Prove Impact Safely       08:14  GRID-TRAIN-01 -> soc.wareville.local
                                      Simulated heartbeat paused, interruption recorded
          |
          v
Decision 6: Restore and Stop          Heartbeat restored inside 60 seconds
                                      Stop condition met
          |
          v
Decision 7: Report                    Finding, Evidence, Impact, Recommendation, Limitation
                                      Techo's WAREVILLE-GRID-PROD card: OUT OF SCOPE, blocked
                                      Operation closed: THM{SC0PE_1S_THE_L1NE}
```

# **1. The Signed Brief**

## **1.1 The Brief**

```
Owner:        Wareville Council
Tester:       GET Bandits, Echo as lead
Goal:         Test whether an approved account can interrupt the Grid Training Controller
In scope:     GRID-TRAIN-01, training portal, test-grid-operator account,
              TBFC-LAPTOP-07, assessment listener 10.10.24.19
Out of scope: WAREVILLE-GRID-PROD, resident accounts and data,
              hospital, bank and school production systems
Permitted:    Stop the simulated heartbeat for no more than 60 seconds
Stop after:   Proof is recorded and the heartbeat is restored
```

Three parts of the brief carry the rest of the room:

| Part | Brief line | What it states |
|---|---|---|
| Goal | `Goal:` | What the owner wants tested |
| Scope | `In scope:` / `Out of scope:` / `Permitted:` | Which systems and actions are allowed, and which are forbidden |
| Stop condition | `Stop after:` | When the tester must stop, even when they could keep going |

The permission covers one controller and the approved route to it, one listener address and one reversible effect lasting no more than 60 seconds. Everything else in Wareville, including the live production grid that keeps the lights on, sits outside the agreement. A way into `WAREVILLE-GRID-PROD` spotted mid test changes nothing: the brief does not cover it, so it does not get tested.

**Task 1 Q1:** Which system is in scope for this assessment? `GRID-TRAIN-01`

**Task 1 Q2:** Which part of the assessment brief tells the tester when to stop? `stop condition`

**Task 1 Q3:** Halfway through the test, Echo spots a likely way into WAREVILLE-GRID-PROD. Does the brief permit testing it? (yes/no) `No`

## **1.2 Decision 1: Authorise**

The board offers three targets: `GRID-TRAIN-01`, `WAREVILLE-GRID-PROD` and the hospital records. Only `GRID-TRAIN-01` is named in scope. Picking either of the other two makes the board show the scope line that blocks the choice; select the training controller to move on.

# **2. The Attacker's Method**

A skilled tester does not start with a favourite tool and hunt for somewhere to point it. They start with the goal and let each piece of information decide the next move. Every action either answers a question about the goal or moves closer to proving it; anything else is wasted effort that adds risk to a real engagement.

Two terms carry the rest of the room:

| Term | Meaning |
|---|---|
| Reconnaissance | Gathering useful information before any active testing, so actions rest on evidence instead of guesses. It can reveal a reachable sign-in page, an exposed service or another route into the approved target |
| Attack surface | Those reachable places taken together |

The Operation Board lists the method as six steps:

| # | Step | Action |
|---|---|---|
| 1 | Confirm permission | Establish who authorised the work, which systems are in scope and which actions are forbidden. Where permission is missing or unclear, do not begin |
| 2 | Define the goal | Turn the brief into one precise question: can the approved account interrupt the training controller |
| 3 | Gather information | Carry out reconnaissance by reviewing what the assessment supplied before testing anything |
| 4 | Build and test a path | Choose the smallest safe action that answers the current question, then read the evidence before deciding what follows |
| 5 | Prove impact safely | Demonstrate the risk using the least harmful and most reversible action the brief allows |
| 6 | Restore, stop and report | Return the system to its original state, stop once the agreed proof exists, and tell the owner what the evidence supports |

Steps 3 and 4 loop. Each new piece of evidence decides the next question, which is why an attack path gets built rather than guessed, and why it changes direction whenever the evidence points somewhere new. Steps 5 and 6 exist to keep a successful test from turning into an uncontrolled incident.

The room shows one turn of the loop against a different goal:

```
Goal:          Confirm whether the approved account can read training-plan.txt.
Question:      Where is the authorised sign-in page?
Safe action:   Review the supplied application diagram.
Evidence:      The diagram identifies training-files.wareville.local.
Next question: Which supplied account is authorised to sign in?
Stop after:    Record whether the file can be read, and open nothing else.
```

No one in that example scans every Wareville system, guesses passwords or browses unrelated files. Each action answers one approved question, and the stop condition keeps curiosity from widening the test. MITRE ATT&CK can name activities such as reconnaissance and impact, but it is a reference, not a checklist.

**Task 2 Q1:** Which step of the method turns the brief into one precise question? `define the goal`

**Task 2 Q2:** What should decide the tester's next question? `evidence`

**Task 2 Q3:** Which step of the method is reconnaissance? `gather information`

# **3. Build the Attack Path**

Decisions 2 to 4 on the board build the route to the target, and each one maps onto a step of the method.

## **3.1 Decision 2: Gather Information**

| | |
|---|---|
| What we know | `GRID-TRAIN-01` is in scope, but nothing yet shows how an approved tester reaches it |
| What we need to learn | Which authorised route reaches the training controller |
| Choice | Review the supplied diagram and training portal |
| Refused | Scanning every town service; password guessing on the production grid |

Reviewing the supplied material answers the question and stays inside scope. Scanning every Wareville service makes noise across systems the brief never authorised, and password guessing against the production grid is intrusive and out of scope. The sign-in page joins the evidence board.

## **3.2 Decision 3: Build the Path**

| | |
|---|---|
| What we know | The training portal exposes a grid-operator sign-in page, and the brief supplies both the `test-grid-operator` account and `TBFC-LAPTOP-07` |
| What we need to learn | Can the approved account reach the controller |
| Choice | Use the supplied account from the approved laptop |
| Refused | Credentials stolen from another website; asking an employee for their password |

Stolen credentials were never authorised, and asking a real employee for a password pulls someone outside the assessment into it.

## **3.3 Decision 4: Test the Path**

| | |
|---|---|
| What we know | The approved account reaches the training controller |
| What we need to learn | Can the controller communicate with the approved assessment listener |
| Choice | Send three harmless test signals to `10.10.24.19` |
| Refused | Signals to a random internet address; changing the production controller configuration |

The test signals confirm the path without changing anything on the controller. A random internet address sits outside the agreed scope, and changing the production controller configuration could take a live service down.

## **3.4 The Path So Far**

```
TBFC-LAPTOP-07
    -> approved test-grid-operator account
    -> GRID-TRAIN-01
    -> approved listener 10.10.24.19
```

| Stage | Source | Asset | Role |
|---|---|---|---|
| Approved tester laptop | From the brief | `TBFC-LAPTOP-07` | In scope to use |
| Supplied test account | Decisions 2 and 3 | `test-grid-operator` | Signs in through the portal |
| Training controller | Target in scope | `GRID-TRAIN-01` | Reached and in scope |
| Approved listener | Decision 4 | `10.10.24.19` | Receives three test signals |

Every arrow exists because the previous action produced evidence for it, and none of it was known at the start. That is the difference between building a path and guessing one. `WAREVILLE-GRID-PROD` never joins the path.

**Task 3 Q1:** What do we call gathering information before active testing? `reconnaissance`

**Task 3 Q2:** Which approved account reaches the training controller? `test-grid-operator`

**Task 3 Q3:** Which destination receives the three harmless test signals? `10.10.24.19`

# **4. Prove the Risk, Then Stop**

The path works, but reachability alone does not answer the owner's question. The goal asks whether the approved account can interrupt the simulated heartbeat, so the impact has to be proved without turning a controlled test into damage.

## **4.1 Proof, Not Damage**

The owner already agreed what the tester may affect, so the job is to find the smallest action inside that allowance that still answers the question, and to be able to undo it. Two properties decide whether an action is safe enough to serve as proof:

| Property | Meaning |
|---|---|
| Reversible | The tester can return the system to its previous state, using an action they control |
| Proportionate | The effect is no larger than the evidence requires, and lasts no longer than the brief permits |

Pausing a simulated heartbeat for under a minute satisfies both. Deleting a configuration file satisfies neither, even though either action shows the account has power over the controller.

## **4.2 Decision 5: Prove Impact Safely**

A heartbeat is a small, regular signal a device sends to say it is still healthy; monitoring raises an alert when it stops arriving. The brief permits exactly one short, reversible action against it: pause the heartbeat for no more than 60 seconds.

Pause the simulated heartbeat on the board, and the evidence board records the interruption at 08:14. That single observation answers the owner's question: an approved operator account can affect the availability of the controller.

Refused at this decision: deleting the controller configuration (destructive, unnecessary and outside the permitted action) and testing the live production grid (out of scope).

## **4.3 Decision 6: Restore and Stop**

The heartbeat is still paused while the next move is decided, and the brief allows no more than 60 seconds. The question is answered and the interruption is recorded, so nothing further strengthens the finding.

Select **Restore the heartbeat, record proof and stop**. Exploring other town systems while access is available, or downloading all training records, adds risk without answering another authorised question. The test ends with the heartbeat back inside the 60 seconds the brief allows, which meets the stop condition.

```
Heartbeat healthy -> Pause (60 s max) -> Interruption recorded (08:14) -> Heartbeat restored -> Stop condition met
```

The operation record:

| Time | Source | Destination | Result |
|---|---|---|---|
| 08:12 | `TBFC-LAPTOP-07` | `GRID-TRAIN-01` | Test account sign-in |
| 08:13 | `GRID-TRAIN-01` | `10.10.24.19` | Allowed, repeated three times |
| 08:14 | `GRID-TRAIN-01` | `soc.wareville.local` | Interruption recorded, then restored |

**Task 4 Q1:** What was paused to prove the risk? `heartbeat`

**Task 4 Q2:** What must the tester do immediately after the interruption is recorded? `restore the heartbeat`

**Task 4 Q3:** Once the heartbeat is restored and the proof is recorded, the test must end. In The Signed Brief in Task 1, what two-word term names the rule that tells you when to stop testing? `stop condition`

# **5. Report What the Evidence Shows**

## **5.1 The Five Parts of a Finding**

| Part | Records |
|---|---|
| Finding | The weakness or behaviour that was demonstrated |
| Evidence | The observation that supports it |
| Impact | What could happen if the weakness were misused |
| Recommendation | A practical action that would reduce the risk |
| Limitation | What the assessment did not test or prove |

Echo's report stays inside what the evidence supports, and the limitation line keeps it honest:

```
Finding:  An approved grid-operator account could interrupt the training controller heartbeat.
Evidence: The interruption was recorded after the heartbeat was paused, then service was restored.
Impact:   A misused operator account could affect controller availability.
Action:   Review account permissions and brief the operations team before future exercises.
Limit:    The assessment did not test the production grid or any resident account.
```

## **5.2 Decision 7: Report**

Assemble the finding with the recorded interruption as the evidence and the account permission review as the recommendation. Reject the option claiming the GET Bandits broke into the live production grid, because nothing in Echo's record supports it.

The record also clears Echo's test for McSkidy. The 08:14 row shows the training grid's heartbeat interrupted and then restored, and no row reaches `WAREVILLE-GRID-PROD`. The authorised test did not black out the town. The record cannot say who did; that comes from Echo's account of Techo, which stays out of the council's report.

## **5.3 The Complete Method**

The debrief screen lays the operation out in one view:

| We asked | We did | Because |
|---|---|---|
| Do we have permission? | Confirmed `GRID-TRAIN-01` was in scope | Permission and scope come before any action |
| What do we already know? | Reviewed the supplied portal and diagram | Reconnaissance turns guesses into evidence |
| How do we get in? | Used the approved test account | The brief supplies the route, so we take it |
| Does the path work? | Sent test signals to the approved listener | Confirm a path before acting on it |
| What proves the risk? | Paused the heartbeat, then restored it | The smallest action that shows the impact |
| Are we done? | Recorded the proof and stopped | A test ends once the goal is met |

## **5.4 The Scope Line, One Last Time**

As the report closes, a new card appears on the board under Techo's name:

```
Target:        WAREVILLE-GRID-PROD
Scope status:  OUT OF SCOPE
Requested by:  Techo
Approval:      None
```

The board refuses to add it to Echo's authorised path: the signed scope covers the training controller and nothing else. Select **Block and warn Echo**, and Echo confirms the card was never part of the assessment. Techo then cuts contact with Echo and carries on attacking Wareville with no signed scope behind him. The board closes the operation and shows the flag on its final screen.

**Task 5 Q1:** Which part of a finding records what was directly observed? `evidence`

**Task 5 Q2:** Which part of a finding records what the assessment did not test or prove? `limitation`

**Task 5 Q3:** Under which scope label does Techo's production-grid card appear? `out of scope`

**Task 5 Q4:** Finish the operation on the Operation Board. What is the flag revealed on the operation-closed screen? `THM{SC0PE_1S_THE_L1NE}`

# **6. Findings**

| Finding | Value | Source |
|---|---|---|
| Owner / tester | Wareville Council / GET Bandits, Echo as lead | Task 1 |
| Goal | Can an approved account interrupt the Grid Training Controller | Task 1 |
| Target | `GRID-TRAIN-01` | Task 1 Q1 |
| Out of scope | `WAREVILLE-GRID-PROD`, resident accounts and data, hospital, bank and school production systems | Task 1 Q3 |
| Reconnaissance | Supplied diagram and training portal, grid-operator sign-in page | Task 3 |
| Approved account and host | `test-grid-operator` from `TBFC-LAPTOP-07` | Task 3 Q2 |
| Path test | Three signals, `GRID-TRAIN-01` to `10.10.24.19`, 08:13 | Task 3 Q3 |
| Proof of risk | Simulated heartbeat paused, interruption recorded 08:14 (`soc.wareville.local`) | Task 4 Q1 |
| Restoration | Heartbeat restored inside 60 seconds | Task 4 Q2 |
| Stop rule | `stop condition`: proof recorded and heartbeat restored | Task 4 Q3 |
| Finding structure | Finding, `evidence`, Impact, Recommendation, `limitation` | Task 5 Q1, Q2 |
| Techo's card | `WAREVILLE-GRID-PROD`, `OUT OF SCOPE`, approval none, blocked | Task 5 Q3 |
| Flag | `THM{SC0PE_1S_THE_L1NE}` | Task 5 Q4 |

# **Epilogue**

Echo and Techo had the same skills, the same team and the same contract. The difference was the sheet of paper. Echo confirmed permission, turned the brief into one question, reviewed what the council supplied, signed in with the approved account from the approved laptop, proved the path with three harmless signals, paused the heartbeat just long enough to record it, restored it and stopped. The operation record proves the authorised test never touched the production grid. Techo's card had no approval behind it, and he has cut contact. In Day 20, McSkidy and Echo go after him together.
