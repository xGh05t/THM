# **Day 01: Who's Home?**
Room: https://tryhackme.com/room/useraccounts-aoc2026-cynuneio91

**Author:** xG//05t\
**Date:** December 1, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment.

> **Note:** Tasks 1 through 3 (`Welcome to AoC 2026!`, `How to Use TryHackMe`, `Join our community`) are event information with no questions and are not covered here.

# **Setting the Scene**

McSkidy has regained access to her SOC and confirmed what she feared: Wareville is empty and she is home alone. Everyone took the "fully paid December off" offer. With the town gone, the cyberspace across Wareville should be silent. It is not. Her SOC shows activity, which means one of two things. Either a townsperson also ignored the suspicious holiday offer, or an unwanted guest is inside the network with intent to harm the town.

McSkidy's workstation runs ElfOS, an operating system exclusive to Wareville that behaves like Windows. Every person allowed on that machine has a user account, and if someone is on the Wareville Workstation who should not be, their account is where the evidence sits. The objective is to assess the user accounts, separate the legitimate users from the intruder, and lock the intruder out.

# **Summary**

Day 01 is a Windows user account triage on the Wareville Workstation. The investigation enumerated local accounts and Administrators group membership in `Local Users and Groups`, then pulled account creation events (Event ID `4720`) and successful logons (Event ID `4624`) from the Security log in `Event Viewer`. The logon window was bounded by the town emptying at 18:00 on 30 Nov and McSkidy's own login at 08:00 on 1 Dec. Every newly created account and every account active in that window became a suspect. The Notice Board and Mail on the desktop supplied the alibis, and named Employee of the Month `Vihari` and new intern `Buzz`. The one suspect with no explanation was `betti_user`, created by the built-in `Administrator` account at 23:47:36 on 29 Nov. Disabling `betti_user` returned the flag `THM{b3tt1_d4ngs_l0ck3d_0ut}`. An optional follow-up traced the root cause to a `todo.txt` in the Recycle Bin recording that the `Administrator` password was still the default.

| Task | Question | Answer |
|---|---|---|
| 4: Setting the Scene | What tells hardware what to do? | `Operating System` |
| 5: Keys to the Workshop | Which group gives an account full control of a Windows machine? | `Administrators` |
| 5: Keys to the Workshop | Which tool shows a record of events on a Windows machine? | `Event Viewer` |
| 5: Keys to the Workshop | What Event ID shows a successful login? | `4624` |
| 6: The Uninvited Guest | Who is the Employee of the Month? | `Vihari` |
| 6: The Uninvited Guest | Who is the new intern? | `Buzz` |
| 6: The Uninvited Guest | What is the flag you receive after disabling the imposter's account? | `THM{b3tt1_d4ngs_l0ck3d_0ut}` |

# **Investigation Chain**

```
Local Users and Groups > Users            enumerate every account on the workstation
          |
          v
Groups > Administrators                   identify accounts holding full control
          |
          v
Event Viewer > Security > ID 4720         list created accounts and who created them
          |
          v
Event Viewer > Security > ID 4624         list logons between 30/11 18:00 and 01/12 08:00
          |
          v
Notice Board + Mail                       match each suspect to an alibi
          |
          v
Disable betti_user (no alibi)             THM{b3tt1_d4ngs_l0ck3d_0ut}
          |
          v
Recycle Bin > todo.txt + 4720 Subject     root cause: Administrator on default password
```

# **1. Operating Systems**

The prologue room (`Snow Trail`, https://tryhackme.com/room/snowtrail) covered which hardware suits which job. Hardware does nothing on its own. The operating system (OS) is the software layer between the user and the hardware: opening an app or saving a file is a request to the OS, and the OS carries it out. Common examples are Windows, macOS and Linux.

For this investigation the relevant OS functions are the ones that govern access. The OS keeps the list of everyone allowed to use the machine, authenticates each login, and enforces what each account can reach. That list of user accounts is the attack surface and the evidence store.

**Task 4 Q1:** What tells hardware what to do? `Operating System`

# **2. Accounts, Groups and the Security Log**

> **Note:** The `4625` and `4732` rows below are standard Windows reference added for context. They are not part of the room's questions.

Windows grants permissions through group membership. Accounts in the `Users` group get standard access. Accounts in the `Administrators` group get full control of the machine: they can create and delete accounts, change security settings, install software and clear logs. Any unexpected member of `Administrators` is a priority finding.

`Event Viewer` is the Windows tool that records what happens on the machine. The Security log holds authentication and account management events. The Event IDs that matter for account triage:

| Event ID | Meaning |
|---|---|
| `4624` | An account successfully logged on |
| `4625` | An account failed to log on |
| `4720` | A user account was created |
| `4732` | A member was added to a security enabled local group |

`4720` answers "who is new and who made them". `4624` answers "who was active and when".

**Task 5 Q1:** Which group gives an account full control of a Windows machine? `Administrators`\
**Task 5 Q2:** Which tool shows a record of events on a Windows machine? `Event Viewer`\
**Task 5 Q3:** What Event ID shows a successful login? `4624`

# **3. Who Has Access**

Opened `Local Users and Groups` from the desktop. The `Users` folder lists every account on the workstation, which establishes the full population to work from.

From there, opened the `Groups` folder and double-clicked `Administrators` to list its members. These accounts hold the master key to the workstation and get the closest scrutiny in the steps that follow.

Command line equivalents (not used in the lab):

```powershell
net user
Get-LocalUser | Select-Object Name, Enabled, LastLogon

net localgroup Administrators
Get-LocalGroupMember -Group Administrators
```

# **4. Who Is New: Event ID 4720**

Opened `Event Viewer` from the desktop. The Security log opens by default. Clicked `Filter Current Log...`, entered `4720` in the Event ID box and clicked OK, which reduced the view to account creation events only.

Each event's details pane shows two accounts: the Subject (the account that performed the creation) and the New Account (the account that was created). Recorded every new account name and its creator. Each one went on the suspect list.

The event that matters:

```
Event 4720, ElfOS-Security-Auditing

A user account was created.

Subject:
    Account Name:       Administrator

New Account:
    Account Name:       betti_user

Log Name:       Security
Source:         ElfOS-Security-Auditing
Logged:         29/11/2026 23:47:36
Event ID:       4720
Task Category:  User Account Management
Level:          Information
Keywords:       Audit Success
Computer:       MCSKIDY-PC
```

The built-in `Administrator` account created `betti_user` on `MCSKIDY-PC` at 23:47:36 on 29 Nov. That is 18 hours 12 minutes before Wareville emptied at 18:00 on 30 Nov, so the account was planted ahead of time. Its creation falls outside the overnight window, and only the `4720` filter surfaces it. `ElfOS-Security-Auditing` is the lab's name for the `Microsoft-Windows-Security-Auditing` provider on real Windows.

Command line equivalent (not used in the lab):

```powershell
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4720} |
  Format-List TimeCreated, Message
```

# **5. Who Was Active Last Night: Event ID 4624**

Reopened `Filter Current Log...`, changed the Event ID to `4624` and clicked OK. The window of interest:

* Start: 18:00 on 30 Nov 2026, when Wareville emptied
* End: 08:00 on 1 Dec 2026, McSkidy's own login

Any successful logon inside that window happened while the town was supposed to be empty. Clicked each event in the window and recorded the account name from the New Logon section of the details pane. Each one went on the suspect list alongside the accounts from Section 4.

> **Note:** The lab displays dates as day/month. `01/12/2026` is 1 December 2026, not 12 January.

> **Note:** `4624` also logs machine and service logons (`SYSTEM`, `DWM-*`, `UMFD-*`, the computer account). These are the OS itself, not people. The suspects are the named user accounts.

Command line equivalent (not used in the lab):

```powershell
Get-WinEvent -FilterHashtable @{
  LogName='Security'; Id=4624
  StartTime=[datetime]'2026-11-30 18:00'
  EndTime=[datetime]'2026-12-01 08:00'
} | ForEach-Object {
  $d = ([xml]$_.ToXml()).Event.EventData.Data
  [pscustomobject]@{
    Time      = $_.TimeCreated
    User      = ($d | Where-Object Name -eq 'TargetUserName').'#text'
    LogonType = ($d | Where-Object Name -eq 'LogonType').'#text'
  }
}
```

# **6. Checking the Alibis**

Every account recorded in Sections 4 and 5 was a suspect. Opened the `Notice Board` and `Mail` from the desktop and looked for a legitimate reason for each suspect to exist or to be logged in overnight. A suspect with a documented reason is innocent. The suspect with no explanation anywhere is the unwanted guest.

The two Task 6 knowledge questions come out of this step:

**Task 6 Q1:** Who is the Employee of the Month? `Vihari`\
**Task 6 Q2:** Who is the new intern? `Buzz`

Crossing the suspect list against the Notice Board and Mail cleared every account except one. That account had no post, no email and no reason to be on the workstation.

# **7. Locking Out the Imposter**

Back in `Local Users and Groups`, double-clicked `betti_user`, ticked `Account is disabled` on the General tab and clicked Apply. The lab checks the choice: a wrong account triggers a warning and is re-enabled automatically. The correct account returned the flag.

Command line equivalent (not used in the lab; the flag was awarded through the GUI step above):

```powershell
Disable-LocalUser -Name betti_user
net user betti_user /active:no
```

**Task 6 Q3:** What is the flag you receive after disabling the imposter's account? `THM{b3tt1_d4ngs_l0ck3d_0ut}`

> **Note:** The room closes Step 6 with an optional extra: look around the workstation to work out how the malicious user got admin access in the first place. The room's hint is that the root cause involves passwords, and Day 02 covers password security.

# **8. Root Cause: Default Administrator Password**

The Subject on the Section 4 `4720` event is the built-in `Administrator`, so the question becomes how the intruder was able to act as `Administrator`.

The answer was in the Recycle Bin. A deleted note, `todo.txt`, read:

```
Admin password is STILL the default. Change it after the holidays!
```

Deleting a file to the Recycle Bin does not remove it. The note stayed recoverable with its contents intact. On real Windows, deleted items sit under `C:\$Recycle.Bin\<SID>\` as a `$R` file (the content) paired with an `$I` file (original path and deletion time).

The built-in `Administrator` account was still on its default password. Anyone who knew or guessed the default could log in as `Administrator` with full control of the workstation, and that account created `betti_user`.

> **Note:** The logon that used the default password is inferred from `todo.txt` and the `4720` Subject. No `4624` for `Administrator` was pulled to observe it directly. The room states `betti_user` held admin access; the `4732` event that added it to `Administrators` was not pulled either.

```
Built-in Administrator left on default password       todo.txt, Recycle Bin
          |
          v
Intruder authenticates as Administrator                (inferred)
          |
          v
29/11/2026 23:47:36  Administrator creates betti_user   Event 4720, MCSKIDY-PC
          |
          v
betti_user holds admin access on the workstation       per the room
          |
          v
betti_user disabled                                      THM{b3tt1_d4ngs_l0ck3d_0ut}
```
