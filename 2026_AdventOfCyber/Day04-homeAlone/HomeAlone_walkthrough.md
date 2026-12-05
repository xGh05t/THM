# **Day 04: /home Alone**
Room: https://tryhackme.com/room/linuxcli-aoc2026-h0bct7wopg

**Author:** xG//05t\
**Date:** December 5, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment against the room's `ECTO1-WEB` machine.

> **Note:** Task 1 (`Introduction`) and Task 3 (`Epilogue`) are story content with no questions. Task 1 is summarized under The Story and Task 3 closes out the document.

# **The Story**

With Wareville deserted, McSkidy is working through an inventory of the Wareville Data Centre for her SOC: every machine, what runs on it and what an attacker could turn into a weapon. Most of it is what she expects. In a back corner she finds an old test machine, dusty and untouched for a long time. She still has a login for it from years ago, though she cannot remember when she last used it.

The room's learning objectives:

1. Move around a Linux file system.
2. Read the contents of a file from the terminal.
3. Check basic system information.
4. Investigate a running service.

# **Summary**

Day 04 is a Linux CLI basics room. McSkidy logs in to the forgotten host `ECTO1-WEB` as `mcskidy`, walks from her home directory to the web root at `/var/www`, and finds an application directory named `ecto1`. It holds a chatbot called ECTO1: a static `index.html` front end, a `quotes.txt` data file and `call-ecto1.sh`, a Bash script that runs both as a CGI backend and as a CLI program. Reading the script with `cat` exposes a keyword trigger that answers with the flag whenever a message mentions a secret, a password, Christmas or a handful of other words.

| Task | Question | Answer |
|---|---|---|
| 2: Old Ghosts | What is the secret revealed in the script file? | `THM{m3rry_chr1stm4s_mcsk1dy}` |

# **Attack Chain**

```
Find the forgotten host                     old test box ECTO1-WEB in the data centre
          |
          v
Log in with a stale account                 mcskidy, login kept from years ago
          |
          v
Enumerate the web root                      cd /var/www ; ls  ->  ecto1  html
          |
          v
Enumerate the app directory                 call-ecto1.sh  index.html  quotes.txt
          |
          v
Read the backend source                     cat call-ecto1.sh
          |
          v
Identify the trigger                        (secret|code|password|christmas|xmas|santa|holiday|winter)
          |
          v
Flag                                        THM{m3rry_chr1stm4s_mcsk1dy}
```

# **1. Finding the Ghost**

The session opens in `mcskidy`'s home directory (`~`, which is `/home/mcskidy`). A web host keeps its content under `/var/www`, so that is the first stop.

```
mcskidy@ECTO1-WEB:~$ cd /var/www/

mcskidy@ECTO1-WEB:/var/www$ ls
ecto1  html

mcskidy@ECTO1-WEB:/var/www$ cd ecto1

mcskidy@ECTO1-WEB:/var/www/ecto1$ ls
call-ecto1.sh  index.html  quotes.txt
```

`html` is the stock web root. `ecto1` is a custom application, and the three files in it make up the whole app:

| File | Role |
|---|---|
| `index.html` | Chat UI served to the browser |
| `call-ecto1.sh` | Backend that builds every reply |
| `quotes.txt` | Line by line quote list the backend draws from |

The prompt reads `user@hostname:path$`, so it tracks the current directory after every `cd`. `pwd` prints the same path on its own when the prompt is trimmed.

# **2. Reading the Front End**

`cat index.html` shows a single page chat client. The relevant part is the submit handler:

```javascript
const res = await fetch('/call-ecto1.sh', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: 'message=' + encodeURIComponent(text)
});
```

Every message typed into the page becomes a form encoded POST of `message=<text>` to `/call-ecto1.sh`. The page greets the user with `Hello there. How can I help?` on load and renders whatever plain text comes back as a bot bubble. All of the logic lives in the backend.

`cat quotes.txt` returns five General Grievous lines from Revenge of the Sith that the backend picks from at random:

```
General Kenobi. You are a bold one.
Time to abandon ship.
You fool! I have been trained in your Jedi arts by Count Dooku.
Anakin Skywalker. I was expecting someone with your reputation to be a little... older.
I will deal with this Jedi slime myself!
```

# **3. Reading the Backend**

```bash
cat call-ecto1.sh
```

## **3.1 Dual CLI and CGI Mode**

The script decides how it was launched by checking `GATEWAY_INTERFACE`, an environment variable the web server sets for CGI programs.

```bash
if [ -n "$GATEWAY_INTERFACE" ]; then
    # Running as CGI
    read -n "${CONTENT_LENGTH:-0}" POST_DATA <&0
    RAW="${POST_DATA#message=}"
    MESSAGE="$(urldecode "$RAW")"
    sleep_thinking
    echo "Content-Type: text/plain"
    echo ""
    reply "$MESSAGE"
else
    # Running directly from the CLI
    echo "ECTO1 - type a message (Ctrl+C to quit):"
    read -r MESSAGE
    reply "$MESSAGE"
fi
```

Under the web server it reads `CONTENT_LENGTH` bytes of POST body from stdin, strips the `message=` prefix, URL decodes it, sleeps 800 to 2500 ms through `sleep_thinking` to fake typing, then prints a `Content-Type` header, a blank line and the reply. From a shell it prints a banner, reads one line and replies. Both paths end in the same `reply` function.

## **3.2 Reply Logic**

`reply` lowercases the input with `${input,,}` and runs it through a chain of `[[ =~ ]]` regex checks. The first match returns, so order decides the answer.

| Priority | Match | Response |
|---|---|---|
| 1 | `secret`, `code`, `password`, `christmas`, `xmas`, `santa`, `holiday`, `winter` | The flag |
| 2 | `general`, `kenobi`, `star wars` | Random line from `quotes.txt` |
| 3 | `eliza`, `techno` | `That name sounds familiar.` |
| 4 | `mcskidy` | `Glad you're back, McSkidy. We haven't spoken in such a long time.` |
| 5 | `date`, `time`, `year`, `today` | Current date followed by `... ohh, it's been that long?` |
| 6 | `hi` or `hey` as whole words, or `hello` | `Hey! Go ahead, ask me anything.` |
| 7 | `stats`, `info`, `help`, `purpose`, `who are you` and similar | ECTO1 self description |
| 8 | `bye`, `goodbye`, `exit`, `quit` | `Goodbye. Talk to you later.` |
| 9 | Anything else | Random ELIZA style filler (`Hmm, go on.`, `Why do you say that?`) |

Two observations from the source:

- The matches are substrings, not words. Only the greeting regex uses the `\<` and `\>` word boundaries. Any message containing `code` returns the flag, so `decode`, `codename` and `barcode` all trip it.
- The Priority 3 and Priority 4 blocks appear twice. The second copies sit after Priority 4 and test the same conditions that already returned, so they never execute.

## **3.3 The Flag**

Priority 1 is the trigger, and it sits above every other check:

```bash
# Prio 1. Flag trigger
if [[ "$input_lc" =~ (secret|code|password|christmas|xmas|santa|holiday|winter) ]]; then
    echo "Glad you asked, I have something for you: THM{m3rry_chr1stm4s_mcsk1dy}"
    return
fi
```

The flag is hard coded in the script, so reading the file is enough. Asking ECTO1 for its secret through the chat page returns the same string.

**Task 2 Q1:** What is the secret revealed in the script file? `THM{m3rry_chr1stm4s_mcsk1dy}`

# **4. Faster Routes**

`grep` pulls the flag without reading the full script. With `-r` it searches the whole web root and prefixes each hit with its file:

```bash
grep -ro 'THM{[^}]*}' /var/www/
```

```
/var/www/ecto1/call-ecto1.sh:THM{m3rry_chr1stm4s_mcsk1dy}
```

The CLI branch reads one line from stdin, so the bot can be driven from a pipe. Calling it through `bash` avoids depending on the execute bit:

```bash
echo "what is the secret" | bash /var/www/ecto1/call-ecto1.sh
```

```
ECTO1 - type a message (Ctrl+C to quit):
Glad you asked, I have something for you: THM{m3rry_chr1stm4s_mcsk1dy}
```

> **Note:** User input in `call-ecto1.sh` only reaches the `[[ =~ ]]` tests and the argument slot of `printf '%b'` inside `urldecode`. It is never passed to `eval` or expanded unquoted in a command position, so the CGI endpoint has no command injection path. The only exposure is the hard coded secret.

# **5. Command Reference**

Commands covered in this walkthrough, mapped to the room's objectives:

| Objective | Command | Purpose |
|---|---|---|
| Move around the file system | `cd <dir>` | Change directory |
| Move around the file system | `ls` | List directory contents |
| Move around the file system | `pwd` | Print the current directory |
| Read file contents | `cat <file>` | Print a file to the terminal |
| Read file contents | `grep -ro <pattern> <dir>` | Search files recursively for a pattern |

The system information and running service objectives map to `whoami`, `hostname` and `uname -a` for the host, and `ps aux` or `systemctl status <service>` for whatever is serving ECTO1.

# **Epilogue**

McSkidy finishes logging the machine in her inventory and feels a moment of sadness, hoping no other ghosts come back to haunt her. She shakes it off. There are defenses to set up, and she gets back to work.
