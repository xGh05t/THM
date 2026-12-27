# **Day 14: The Pickpocket**
Room: https://tryhackme.com/room/malwareawareness-aoc2026-593d0b1e31

**Author:** xG//05t\
**Date:** December 14, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment. The info stealer used in Task 4 is the room's safe stand-in, and it only reads made-up practice logins belonging to fictional Wareville residents.

> **Note:** Day 14 is an awareness room. There is no exploitation and no code to reverse. Tasks 1 to 3 are reading and questions, and Task 4 runs one script on the practice machine to show the attack and the defense side by side.

# **The Story**

It is "Blackout" week in Wareville. The GET Bandits, Echo and Techo, have cut the town's power, and McSkidy is working by the light of a backup generator, sorting through the tools the Bandits left behind.

On one recovered machine she finds a tiny program that ran quietly in the background, with nothing to see or hear. It had been lifting saved passwords out of people's web browsers, one machine at a time, across the whole town. That is how the Bandits walked into every computer in Wareville as if they owned it. McSkidy needs to understand what the program is, how it got onto everyone's machines, and how the town shuts it down.

The room's learning objectives:

1. Understand what malware is, and the myths that let it succeed.
2. Recognize the main types of malware and how they differ.
3. See how an info stealer lifts the passwords saved in a web browser.
4. Learn the everyday habits that stop it: a password manager, MFA, and careful downloads.
5. Watch a safe stand-in info stealer at work, and see a password manager shut it down.

# **Summary**

Day 14 follows a single piece of malware, an info stealer, from what it is to how it lands to what it takes. Task 2 defines malware and separates the main types, with the info stealer as the digital pickpocket. Task 3 covers the delivery path (cracked "free" software) and the reason browser password stores fall so easily: the passwords are scrambled, but the key that unscrambles them lives on the same computer. Task 4 replays the attack with `peek-passwords.sh`, which pulled four saved logins out of the practice browser in plain text, one of them carrying the flag `THM{y0ur_br0ws3r_sp1lls_secr3ts}`. Pointing the same tool at Van Freezy's password manager vault with `--target vault` returned nothing, because the vault's master password is not stored on the machine.

| Task | Question | Answer |
|---|---|---|
| 2: What Is Malware? | What two words is "malware" short for? | `Malicious Software` |
| 2: What Is Malware? | Which type of malware pretends to be something safe so that you'll open it? | `Trojan` |
| 2: What Is Malware? | Which type of malware quietly watches and steals your data? | `Spyware` |
| 3: There's No Such Thing as Free Software | What should you use instead of your browser to store your passwords? | `Password Manager` |
| 3: There's No Such Thing as Free Software | What is the security habit, often called "two-step verification," that requires a second thing besides your password? | `Multi-Factor Authentication` |
| 3: There's No Such Thing as Free Software | The key that unlocks the scrambled browser passwords is kept on the same `[ ? ]` as the passwords | `Computer` |
| 3: There's No Such Thing as Free Software | Is a cracked copy of expensive software a safe way to save money? | `Nay` |
| 4: Catch It in the Act | What is the flag hidden among the stolen logins? | `THM{y0ur_br0ws3r_sp1lls_secr3ts}` |
| 4: Catch It in the Act | When you pointed the tool at the password manager vault, what did it manage to steal? | `Nothing` |

# **Attack Chain**

```
Lure                                  "Free" cracked copy of paid software
          |
          v
Execution                             Trojan installer runs, info stealer
                                      drops and sits quietly in the background
          |
          v
Collection                            Reads the browser's saved login store
          |
          v
Decryption                            Unlocks the store with the key kept
                                      on the same computer
          |
          v
Exfiltration                          Usernames and passwords in plain text
                                      shipped to the operators
          |
          v
Access                                Bandits sign in as the residents
          |
          v
Lab replay                            ./peek-passwords.sh
                                      4 logins, THM{y0ur_br0ws3r_sp1lls_secr3ts}
          |
          v
Vault check                           ./peek-passwords.sh --target vault
                                      vault LOCKED, Nothing stolen
```

# **1. What Malware Is**

Malware is short for malicious software: an ordinary program in every respect except that it was written to work against the person running it, usually without them knowing it is there. The best malware is the kind nobody notices, which describes the program McSkidy recovered.

**Task 2 Q1:** What two words is "malware" short for? `Malicious Software`

The room clears up four myths before covering types, because each one is a reason people let malware run:

| Myth | Reality |
|---|---|
| "I'd know if my computer was infected." | Successful malware stays hidden and keeps the machine working normally, so there is nothing to notice |
| "It only happens if you visit dodgy websites." | Normal looking downloads, email attachments and ads on legitimate sites carry it too |
| "Antivirus means I'm completely safe." | Antivirus is a safety net. New malware can get past it |
| "It's only a problem for big companies." | Everyday users are targeted constantly because their passwords and logins have value |

The room lists six members of the malware family:

| Type | Defining trait | Room analogy | Role in the Wareville attack |
|---|---|---|---|
| Virus | Hides inside a file or program and spreads when it runs | A cold passed around through shared things | None |
| Worm | Spreads across a network by itself, no click required | A weed | None |
| Trojan | Poses as something safe so the victim opens it | A gift box with something nasty inside | The delivery wrapper: the "free" software that carried the stealer in |
| Ransomware | Locks files and demands payment to unlock them | A burglar who changes the locks and sells you the key | None |
| Spyware / info stealer | Quietly watches the victim and steals their data | A pickpocket | The program McSkidy found |
| Adware | Floods the victim with ads and tracks activity | Junk mail that never stops | None |

The info stealer is the fifth entry, the pickpocket. The categories overlap in practice: a single infection is often a Trojan on the way in and a stealer once it runs, which is the Wareville pattern. An info stealer makes no noise, slows nothing down and shows no window. It finishes in seconds, and everything it takes stays valid until the victim changes it.

**Task 2 Q2:** Which type of malware pretends to be something safe so that you'll open it? `Trojan`

**Task 2 Q3:** Which type of malware quietly watches and steals your data? `Spyware`

# **2. There Is No Such Thing as Free Software**

The stealer did not break into Wareville's machines. An info stealer does nothing until someone runs it, so its whole job is getting the victim to run it. The room names four routes in:

| Route | What it looks like |
|---|---|
| "Free" versions of paid software | A cracked game, a free copy of an expensive program, an activation tool that "unlocks" paid features |
| Fake downloads | A site that looks like the real vendor and offers the installer the victim was searching for |
| Ads and search results | Attackers pay to put fake download links at the top of the results |
| Email attachments and links | An attachment that "needs" to be opened |

The room's takeaway: good software costs real money to make, so anything valuable handed out for free deserves the question of who is paying for it. The installer may even deliver the program it promised, with the stealer riding along underneath.

Real info stealer families such as RedLine, Raccoon, Vidar and Lumma have spread through cracked software and fake installers. They are sold or rented to operators as a service, and the data they collect is bundled per victim into a "log" that gets used directly or resold. A typical log holds:

| Data | Why it matters |
|---|---|
| Saved browser passwords | Direct sign-in to every saved site |
| Browser cookies and session tokens | Reuse an already signed-in session without the password |
| Autofill data | Names, addresses, phone numbers, saved card details |
| Crypto wallet files and app tokens | Wallets, Discord, Telegram and similar accounts |
| System details | Machine name, IP, installed software, often a screenshot |

The cracked copy saved the residents the price of the software and cost them every account they had saved in their browser.

**Task 3 Q4:** Is a cracked copy of expensive software a safe way to save money? `Nay`

# **3. Why Saved Browser Passwords Fall**

Browsers do not store saved passwords as plain text. They encrypt them. The weakness is where the key lives. To fill in a password without asking the user anything, the browser has to unlock the store on its own, so the key sits on the same computer, available to any program running as that user. The stealer runs as that user.

| Browser | Credential store | Where the key lives |
|---|---|---|
| Chrome / Edge on Windows | `Login Data` SQLite database in the profile folder | AES key stored in `Local State`, wrapped with Windows DPAPI under the user's own account |
| Chrome on Linux | `Login Data` in `~/.config/google-chrome/` | Desktop keyring (GNOME Keyring or KWallet), with a hardcoded fallback when no keyring is present |
| Firefox | `logins.json` in the profile folder | `key4.db` in the same profile, protected only if the user sets a Primary Password |

On Windows, DPAPI unwraps the key for any process in the user's session with a single call, `CryptUnprotectData`. The stealer reads `Local State`, unwraps the key, opens `Login Data` and decrypts every row. Chrome 127 (July 2024) added App-Bound Encryption on Windows, starting with cookies, which uses a SYSTEM level service to check that the app asking for the key is Chrome itself. Stealer families including Lumma, Vidar and StealC shipped workarounds within a few months. The underlying problem stays the same: a lock that opens itself for the user also opens for code running as the user.

**Task 3 Q3:** The info stealer can read your scrambled browser passwords because the key that unlocks them is kept on the same `[ ? ]` as the passwords. `Computer`

# **4. The Habits That Stop It**

The room's answer is three habits, and each one breaks a different link in the chain.

| Habit | Link it breaks | How |
|---|---|---|
| Careful downloads | Execution | No cracked software, no installers from ads or random links. Get programs from the vendor or the platform's official store, and the Trojan never runs |
| Password manager | Collection and decryption | The vault is encrypted with a key derived from a master password that is never written to disk. A stealer that copies the vault file gets ciphertext with nothing on the machine to open it |
| Multi-Factor Authentication | Access | A stolen password alone no longer signs anyone in. The attacker also needs the second factor: a code, a push approval or a hardware key |

**Task 3 Q1:** According to this task, what should you use instead of your browser to store your passwords? `Password Manager`

**Task 3 Q2:** What is the name of the security habit, often called "two-step verification," that requires a second thing besides your password to log in? `Multi-Factor Authentication`

The room is upfront that neither tool is magic, which is why it pushes all three habits together:

> **Note:** A password manager stops the quiet file grab that emptied Wareville's browsers. Malware already running as the user can still capture the master password as it is typed.

> **Note:** MFA protects the sign-in step, not a session that already exists. Stealers grab logged-in session cookies for that reason, and a stolen session cookie can drop the attacker into an account that already passed MFA. After an infection, changing passwords is only half the cleanup. Signing out of all sessions on each affected account kills the stolen cookies too.

# **5. Catching It in the Act**

The practice machine started in Task 1 holds the quarantined tool. From a terminal on its desktop:

```
cd ~/recovered-tool
ls
peek-passwords.py  peek-passwords.sh
```

`peek-passwords.sh` is the launcher and `peek-passwords.py` is its helper. Only the launcher needs to be run. With no arguments it does what the real stealer did and reads the browser's saved logins:

```
./peek-passwords.sh

[*] Found 4 saved login(s) in this browser:

  [+] https://mail.wareville.thm/
      username: holly.evergreen
      password: Winter2024!

  [+] https://bank.wareville.thm/
      username: e.scrooge
      password: M0neyB4gs$

  [+] https://shop.wareville.thm/
      username: b.baubles
      password: THM{y0ur_br0ws3r_sp1lls_secr3ts}

  [+] https://forum.wareville.thm/
      username: echo
      password: h0hoho2024
```

Four logins, in plain text, in about two seconds, with no prompt and no master password in the way.

| Site | Username | Password |
|---|---|---|
| `https://mail.wareville.thm/` | `holly.evergreen` | `Winter2024!` |
| `https://bank.wareville.thm/` | `e.scrooge` | `M0neyB4gs$` |
| `https://shop.wareville.thm/` | `b.baubles` | `THM{y0ur_br0ws3r_sp1lls_secr3ts}` |
| `https://forum.wareville.thm/` | `echo` | `h0hoho2024` |

The flag sits in place of the password on `b.baubles`'s shop login. Two other details stand out in the haul. `Winter2024!` and `h0hoho2024` both follow the season plus year pattern that password sprays try first, so even without a stealer they would not last long. The forum login belongs to `echo`, the same name as one of the GET Bandits.

**Task 4 Q1:** What is the flag hidden among the stolen logins? `THM{y0ur_br0ws3r_sp1lls_secr3ts}`

Van Freezy kept her bank login in a password manager instead of the browser. The same tool, pointed at her vault:

```
./peek-passwords.sh --target vault

[*] Trying to steal from the password-manager vault: /home/ubuntu/vault/vanfreezy.kdbx
[!] The vault is LOCKED.
[!] It needs a master password that is NOT stored on this machine.
[!] Nothing was stolen.
```

The vault at `/home/ubuntu/vault/vanfreezy.kdbx` is a KeePass database. KeePass derives the vault's encryption key from the master password each time the vault opens, so the key exists only while Van Freezy has it unlocked. The stealer finds the file, but nothing on disk opens it. The browser store gave up everything in two seconds. The vault gave up nothing.

**Task 4 Q2:** When you pointed the tool at the password manager vault, what did it manage to steal? `Nothing`

# **6. Findings**

| Finding | Value | Source |
|---|---|---|
| Malware type | Info stealer (spyware family), delivered as a Trojan | Task 2 |
| Delivery path | Cracked "free" software | Task 3 |
| Root weakness | Browser store's decryption key kept on the same computer | Task 3 Q3 |
| Tool location | `~/recovered-tool/` | Task 4 |
| Tool files | `peek-passwords.sh` (launcher), `peek-passwords.py` (helper) | Task 4 |
| Browser logins stolen | 4 | Task 4 |
| Mail | `holly.evergreen` : `Winter2024!` | Task 4 |
| Bank | `e.scrooge` : `M0neyB4gs$` | Task 4 |
| Shop | `b.baubles` : `THM{y0ur_br0ws3r_sp1lls_secr3ts}` | Task 4 Q1 |
| Forum | `echo` : `h0hoho2024` | Task 4 |
| Vault target | `/home/ubuntu/vault/vanfreezy.kdbx` | Task 4 |
| Vault result | Locked, master password not on the machine, nothing stolen | Task 4 Q2 |
| Flag | `THM{y0ur_br0ws3r_sp1lls_secr3ts}` | Task 4 Q1 |

# **Epilogue**

The pickpocket never picked a lock. The residents invited it in with a free download, and the browser handed over its own key. Every login McSkidy recovered came out the same way, and the one that did not was the one sitting behind a master password that only lived in Van Freezy's head. Same tool, same machine, two seconds against nothing at all.
