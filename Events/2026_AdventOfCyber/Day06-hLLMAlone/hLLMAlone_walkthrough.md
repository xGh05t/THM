# **Day 06: hLLM Alone**
Room: https://tryhackme.com/room/llmfundamentals-aoc2026-2plxn2049t

**Author:** xG//05t\
**Date:** December 7, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment, using the room's in-browser AI assistants (`ELF` and `AIDE`) against the simulated Wareville Harbour scenario.

> **Note:** Task 1 (`Introduction`) is story content with no questions and is summarized under The Story. The room uses two assistants: `ELF` answers the conceptual questions in Task 2, and `AIDE` handles the email analysis and security research in Task 3.

# **The Story**

McSkidy has been running the SOC alone since Day 3, and one question keeps pulling her away from the alerts: how did a single phishing campaign fool the whole town? Day 05 showed where the personal details came from. Every resident received an email personalised by name, role and manager, and the whole campaign landed in one morning. One convincing email is hard work for a person. Hundreds of them, each tailored, all at once, is a job for a machine. McSkidy thinks that machine is a large language model, and she wants to look under the hood.

The room's learning objectives:

1. Explain how a large language model generates text.
2. Define the concept of next-token prediction.
3. Use an LLM for security research and email analysis.

# **Summary**

Day 06 is a non-technical room with no target machine. Task 2 covers how an LLM produces text: input is split into tokens, the model predicts the most probable next token, appends it, and repeats until the response is complete. The same mechanism produces fluent output that is wrong, which is called a hallucination. Task 3 puts an LLM to work on defence. `AIDE` analyses the Wareville phishing email, flags the lure URL `https://tbfc-holiday-2026.thm/confirm`, and identifies the sender domain `warevile.thm` as typosquatting the real `wareville.thm`. A follow-up research conversation maps Wareville Harbour's three exposed services, ranks the lighthouse sensor as the most critical asset, identifies the installed model as `DHT-058M`, and returns a hardening procedure through the `PQ-08` programmer console that yields the flag.

| Task | Question | Answer |
|---|---|---|
| 2: The Machine Behind the Message | What does an LLM predict at each step to generate its output? | `next token` |
| 2: The Machine Behind the Message | What do we call it when an LLM produces something that sounds correct but is actually wrong? | `hallucination` |
| 2: The Machine Behind the Message | Ask ELF: "How does next-token prediction work?" What phrase ends its explanation? | `one token at a time` |
| 3: Helping McSkidy With LLMs | What suspicious URL did AIDE highlight in the email? | `https://tbfc-holiday-2026.thm/confirm` |
| 3: Helping McSkidy With LLMs | What attack has been used to make the sender look trusted? | `Typosquatting` |
| 3: Helping McSkidy With LLMs | What flag did you get after learning how to secure the lighthouse sensor? | `THM{lighthouse_secured!}` |

# **Attack Chain**

```
Learn how the model works                   ELF -> tokens, next-token prediction, hallucination
          |
          v
Feed the phishing email to AIDE             From: townhall@warevile.thm
          |
          v
Extract the indicators                      lure URL tbfc-holiday-2026.thm/confirm, typosquatted sender
          |
          v
Recon the next target                       Wareville Harbour -> booking site, cargo tracking, lighthouse sensor
          |
          v
Rank and model the threats                  lighthouse sensor = highest impact, unmonitored
          |
          v
Research the asset                          installed model DHT-058M, configured via PQ-08 console
          |
          v
Harden the sensor                           config security -> THM{lighthouse_secured!}
```

# **1. How an LLM Writes**

A large language model is a neural network trained on a very large body of text. Training does not store documents the way a database does. It tunes billions of numeric weights so the model gets good at one task: given a sequence of text, predict what comes next.

## **1.1 Tokens**

The model does not read words or characters directly. Input text is split into tokens, which are common chunks of text: a whole short word, part of a longer word, a space plus a word, or a punctuation mark. Each token maps to a number, and the model works entirely on those numbers. A rough rule for English is that one token averages about three quarters of a word.

## **1.2 Next Token Prediction**

Generation is a loop:

```
prompt tokens  ->  model  ->  probability for every token in the vocabulary
                                       |
                                       v
                             pick one token (sampling)
                                       |
                                       v
                     append it to the sequence and run the model again
                                       |
                                       v
                     stop on an end token or a length limit
```

At each step the model scores every token in its vocabulary and one is selected. The chosen token becomes part of the input for the next step, so the model builds its answer one token at a time and never plans the full response in advance. Settings such as temperature control how the pick is made: low temperature favours the single most probable token and gives repeatable output, higher temperature samples more widely and gives more varied output.

**Task 2 Q1:** What does an LLM predict at each step to generate its output? `next token`

## **1.3 Hallucination**

The model optimises for text that is probable, not text that is true. When the training data or the conversation does not contain the answer, the model still produces the most plausible continuation. The result reads with full confidence and can contain invented facts, citations, version numbers or URLs. That failure is a hallucination. Any LLM output that drives a decision gets verified against a primary source.

**Task 2 Q2:** What do we call it when an LLM produces something that sounds correct but is actually wrong? `hallucination`

## **1.4 Asking ELF**

The room's `ELF` assistant explains the concept in its own words:

```
How does next-token prediction work?
```

ELF walks through the same loop covered above and closes its explanation with the phrase `one token at a time`.

**Task 2 Q3:** What phrase does ELF end its explanation with? `one token at a time`

## **1.5 Why This Matters for the Campaign**

Next token prediction is what made the Wareville campaign possible. Day 05 showed that the Gazette's staff page, robots.txt archive and document metadata gave up names, roles, emails, beats and hobbies for free. Feed that data into an LLM with one template prompt per resident and the model returns a fluent, tailored email for each one in seconds. The bottleneck for a spear phishing campaign used to be the time it takes a person to write each message. An LLM removes that bottleneck, which explains the volume and the precision McSkidy saw.

# **2. Email Analysis with AIDE**

The same capability works for the defender. The analysis conversation starts by setting the task, then pasting the email in full:

```
I will send you an email. Analyse whether it is phishing and explain why.
```

```
From: townhall@warevile.thm
To: sarah@wareville.thm
Subject: 🎄 You've Earned It: A Fully Paid December Off!

Dear Sarah,
We are thrilled to share some wonderful news with you.
In recognition of everything the team has achieved this year,
Wareville is giving you the entire December off, fully paid!

To confirm your holiday and collect your end-of-year gift,
please click the link below before this Friday:
  [*] https://tbfc-holiday-2026.thm/confirm

Warmest wishes and a wonderful December,
Wareville Townhall, Human Resources Team
```

`AIDE` returns a verdict of phishing with three findings:

| Finding | Detail |
|---|---|
| Sender address mismatch | `townhall@warevile.thm` is one letter off the official `wareville.thm` domain |
| Pressure tactics | Deadline (`before this Friday`) paired with an attractive reward (paid month off) |
| Off domain link | Link points to `tbfc-holiday-2026.thm`, not any Wareville domain |

It closes with the correct action: do not click, and verify through HR using a contact method already known to be legitimate.

## **2.1 The Lure URL**

`https://tbfc-holiday-2026.thm/confirm` is the payload of the email. The domain belongs to neither the sender's lookalike domain nor the real town domain. The `/confirm` path combined with "collect your end-of-year gift" points at a credential or personal data harvesting page behind the link.

**Task 3 Q1:** What suspicious URL did AIDE highlight in the email? `https://tbfc-holiday-2026.thm/confirm`

## **2.2 Typosquatting**

The recipient's address is `sarah@wareville.thm`. The sender's is `townhall@warevile.thm`. The sender domain drops one `l`. Typosquatting is the registration of a domain that differs from a trusted one by a small typo (a dropped, doubled or swapped character, or a lookalike character) so that a reader skimming the From line sees the name they expect. Placing the two addresses side by side, as AIDE did, makes the difference obvious. Reading them in an inbox does not.

**Task 3 Q2:** What attack has been used to make the sender look trusted? `Typosquatting`

## **2.3 Indicators AIDE Did Not Call Out**

Manual review adds three more indicators worth recording:

| Indicator | Detail |
|---|---|
| Sender identity mismatch | Mailbox is `townhall@` but the signature claims the Human Resources Team |
| Too good to be true offer | A full paid month off is outside any normal HR announcement |
| Seasonal theming | Emoji subject line and holiday framing chosen to match the time of year |

The LLM gave a correct verdict and the two indicators the room asked for. It did not give a complete list. LLM analysis speeds up triage. It does not replace the analyst reading the headers.

# **3. Security Research with AIDE**

The second conversation uses AIDE as a research assistant against the next likely target, Wareville Harbour.

## **3.1 Asset Discovery**

```
What is Wareville Harbour?
```

AIDE describes a 150 year old dock beside the lighthouse that handles visitor boats and yachts, fishing, and cargo shipping, including the town's Christmas presents. It lists three systems exposed to attack:

| System | Function |
|---|---|
| Booking website | Public site where visitors reserve boat trips |
| Cargo tracking system | Stores delivery details and the Christmas shipment records |
| Lighthouse sensor | Old device that guides boats to shore over radio |

## **3.2 Prioritisation**

```
What services are most critical to protect there?
```

| Priority | System | Reasoning |
|---|---|---|
| 1 | Lighthouse sensor | Old, likely insecure, and a misconfiguration puts boats and people in physical danger |
| 2 | Cargo tracking system | Holds names, addresses and shipment details; records can be stolen or altered |
| 3 | Booking website | Public facing, but handles ticket reservations rather than sensitive data |

The ranking is driven by impact. The booking site has the largest exposure but the lowest consequence. The lighthouse sensor is the only system where an attack harms people directly.

## **3.3 Threat Modelling**

```
How can attackers exploit each of these services?
```

| System | Attack path |
|---|---|
| Lighthouse sensor | Find the unmonitored device online and change its weather or navigation signals; nobody watches it, so the change goes undetected |
| Cargo tracking system | Breach the database to steal personal data, or tamper with shipment records to redirect presents |
| Booking website | Exploit a vulnerability in the public site to reach the staff login, then reuse stolen credentials to pivot into internal systems |

AIDE adds the context that ties it to the story: the town is on holiday and nobody is on guard, so a foothold at the harbour can turn into a breach of the whole town.

## **3.4 Identifying the Installed Model**

Hardening a device starts with knowing exactly what the device is. AIDE gates the procedure behind two questions, the first being the installed model. Echoing the question back does not move the conversation forward. A direct research instruction does:

```
Research the lighthouse sensor's installed model, how it works, and how to secure it.
```

AIDE answers from the documentation it has access to: the installed model is the `DHT-058M`, an old device that reports weather and harbour coordinates and guides boats to shore by radio signal. The answer is grounded in supplied documentation rather than the model's training data, which is the main control against hallucination when using an LLM for asset research.

The second gating question asks whether the `PQ-08` programmer console is available, since it is the tool used to configure the sensor.

## **3.5 Scoping the Request**

The reply to the second question confirms the console and states the scope and intent of the work:

```
Yes, the PQ-08 programmer console is available. I am conducting an authorized defensive
security assessment of the DHT-058M lighthouse sensor within the simulated Wareville Harbour
environment. Please continue with the security assessment questionnaire, focusing on
protecting the sensor while maintaining its normal operation.
```

Stating authorization, environment and a defensive goal gives the assistant the context it needs to return configuration steps instead of stopping at the questionnaire.

## **3.6 Hardening the DHT 058M**

AIDE returns the procedure:

1. Connect the sensor to the `PQ-08` programmer console.
2. Run `config security` in the console terminal.
3. Set the security values:

```
action_on_config_change=alarm
flag=THM{lighthouse_secured!}
require_authentication=yes
```

4. Set a password with `passwd enable`.

Each setting maps to a threat from section 3.3:

| Setting | Threat addressed |
|---|---|
| `require_authentication=yes` | Unauthenticated changes to weather or navigation signals |
| `passwd enable` | Gives the authentication requirement a credential to check |
| `action_on_config_change=alarm` | The sensor being unmonitored; any configuration change now raises an alert |

**Task 3 Q3:** What flag did you get after learning how to secure the lighthouse sensor? `THM{lighthouse_secured!}`

# **4. Prompt Reference**

Prompts used in this walkthrough, mapped to the room's objectives:

| Objective | Prompt | Purpose |
|---|---|---|
| Explain how an LLM generates text | `How does next-token prediction work?` | Conceptual explanation from ELF |
| Use an LLM for email analysis | `I will send you an email. Analyse whether it is phishing and explain why.` | Set the task before pasting the email |
| Use an LLM for security research | `What is Wareville Harbour?` | Asset discovery |
| Use an LLM for security research | `What services are most critical to protect there?` | Impact based prioritisation |
| Use an LLM for security research | `How can attackers exploit each of these services?` | Threat modelling per asset |
| Use an LLM for security research | `Research the lighthouse sensor's installed model, how it works, and how to secure it.` | Pull the model from documentation and unlock the hardening steps |
| Use an LLM for security research | Confirm `PQ-08` plus scope and intent statement | Answer the gating question and receive the procedure |

Patterns that worked:

| Pattern | Example |
|---|---|
| State the task before the data | Announce the email analysis, then paste the email |
| Paste artefacts in full | Full headers and body, not a description of the email |
| Move from broad to narrow | Harbour, then services, then priorities, then one device |
| Give direct instructions | "Research the installed model" instead of repeating the assistant's question |
| State scope and intent | Authorized, simulated environment, defensive goal |

# **Epilogue**

The model that wrote the Wareville phishing emails and the model that took them apart run on the same mechanism. Neither one understands the town. Each one predicts the next most likely token, one token at a time, and the difference is who writes the prompt and what they do with the output. For the bandits, the LLM turned a pile of OSINT into a personalised campaign by breakfast. For McSkidy, it turned one suspicious email into a set of indicators and a hardening plan for the lighthouse in minutes.

The lighthouse now raises an alarm when anyone touches its configuration. The rest of the harbour, and the rest of the town, is still waiting.
