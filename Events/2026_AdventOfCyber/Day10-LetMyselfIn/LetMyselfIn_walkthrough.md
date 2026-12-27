# **Day 10: Let Myself In**
Room: https://tryhackme.com/room/sqli-aoc2026-doaxahxvpp

**Author:** xG//05t\
**Date:** December 10, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment, against the room's simulated Bank of Wareville Admin Portal.

> **Note:** There is no target machine or AttackBox for this day. The portal loads from the View Site button at the top of Task 2 and runs in the room's split screen view, so there is no target IP to record. The whole attack is one string typed into a login form. Task 1 is the story.

# **The Story**

A holiday giveaway too good to be true, a fully paid December off courtesy of the boss, hit every inbox in Wareville at once. The whole town packed up and left, except McSkidy. She is holding the fort alone from her SOC hall, where every system in town reports in, and by now she knows the crew behind the breaches by name: the GET Bandits, the web application hackers.

The alert on her board shows their signature again, this time against the Bank of Wareville Admin Portal. It is the move they always open with, an authentication bypass that walks through the login page without a valid password. They got in, and they left a stash of their own files on the dashboard behind that login. If the Bandits' files are there for the taking, McSkidy is going in after them the same way they did. No key, no password.

The room's learning objectives:

1. Understand what an authentication bypass is and why login pages are prime targets.
2. Understand what SQL injection is and why it is dangerous.
3. Bypass a login using a basic SQL injection payload.
4. Understand how parameterised queries prevent SQL injection.

# **Summary**

Day 10 is a SQL injection authentication bypass room. The Bank of Wareville Admin Portal builds its login query by pasting the username and password straight into a SQL string: `SELECT * FROM users WHERE username = '<input>' AND password = '<input>';`. The portal's Query Preview panel shows that query live as you type. Entering `' OR 1=1 --` in the username field closes the username string early, adds a condition that is always true, and comments out the password check. The database returns every row in `users`, the application treats that as a successful login, and the admin dashboard opens. The dashboard holds the flag `THM{SN34K3D_P45T_TH3_FR0NT_D00R}`, the GET Bandits' Operation Files (a log of the endpoints they hit, including Town Hall records and TBFC portals), and a side by side comparison of the vulnerable query against a parameterised one. Parameterised queries, also called prepared statements, close the hole by sending user input to the database as data that can never be read as SQL.

| Task | Question | Answer |
|---|---|---|
| 2: Breaking In | What type of vulnerability allows an attacker to manipulate SQL queries through user input? | `SQL Injection` |
| 2: Breaking In | What is the flag displayed on the admin dashboard after successfully bypassing the login? | `THM{SN34K3D_P45T_TH3_FR0NT_D00R}` |
| 2: Breaking In | What type of SQL query defence treats user input as data rather than executable code? | `Parameterised Queries` |
| 2: Breaking In | In SQL, what is the name for the -- sequence that tells the database to ignore the rest of a line? | `Comment` |

# **Attack Chain**

```
Open the portal                     Task 2 -> View Site (split screen)
          |
          v
Read the login query                SELECT * FROM users WHERE username = '<u>' AND password = '<p>';
          |
          v
Close the username string           username field starts with '
          |
          v
Add an always true condition        OR 1=1
          |
          v
Comment out the password check      --
          |
          v
Final query returns every row       SELECT * FROM users WHERE username = '' OR 1=1 -- ' AND password = '';
          |
          v
Logged in as the first user         McSkidy, admin dashboard
          |
          v
Flag and Operation Files            THM{SN34K3D_P45T_TH3_FR0NT_D00R}
```

# **1. Authentication Bypass**

An authentication bypass is any trick that gets past a login without valid credentials. Login pages are prime targets because they are the one door every user is supposed to pass through, and everything worth taking sits behind them. The room lists the common routes in:

| Route | How it works |
|---|---|
| Default or weak credentials | The vendor's `admin` / `admin` was never changed, or the password is easy to guess |
| Logic flaws | The application skips or misorders a check, so a request lands past the login without passing it |
| Session and token tricks | A forged, reused or predictable session token is accepted as proof of login |
| SQL injection | The login form's input rewrites the database query that checks the password |

The room points to the OWASP Top 10, where broken authentication has its own category (Identification and Authentication Failures), and cites CVE-2022-1388, the 2022 F5 BIG-IP flaw where crafted requests bypassed iControl REST authentication on the management interface and led to command execution on the appliance. The GET Bandits use the fourth route.

# **2. How the Login Query Is Built**

When a user submits the form, the portal asks the database whether a matching account exists. For a normal login as `mcskidy` with the password `letmein`, the query is:

```sql
SELECT * FROM users WHERE username = 'mcskidy' AND password = 'letmein';
```

If a row comes back, the login succeeds. If nothing comes back, it fails. The flaw is in how that string is assembled. The application glues the user's input directly between the quotes, which in a PHP backend looks something like this (illustrative, not the portal's source):

```php
$query = "SELECT * FROM users WHERE username = '" . $_POST['username'] .
         "' AND password = '" . $_POST['password'] . "';";
```

The database has no way to tell which characters the developer wrote and which ones the user typed. It receives one string and runs all of it as SQL. Any input that contains a single quote can end the username string early and start writing SQL of its own. That is SQL injection.

The portal's Query Preview panel shows the finished query as you type, which makes the quotes easy to watch. Type a plain username and it sits neatly inside its quotes. Type a `'` and the quotes stop lining up.

**Task 2 Q1:** What type of vulnerability allows an attacker to manipulate SQL queries through user input? `SQL Injection`

# **3. Building the Payload**

The payload goes in the username field:

```
' OR 1=1 --
```

Each piece has one job:

| Piece | Job |
|---|---|
| `'` | Closes the username string the developer opened, so the username becomes empty |
| `OR 1=1` | Adds a condition that is always true (a tautology), so the `WHERE` clause matches every row |
| `--` | Starts a SQL comment, so the database ignores everything after it, including `AND password = ''` |

Dropped into the template, the query becomes:

```sql
SELECT * FROM users WHERE username = '' OR 1=1 -- ' AND password = '';
```

The database reads it as:

```sql
SELECT * FROM users WHERE username = '' OR 1=1
```

Whether or not any user has an empty username, `1=1` is true for every row, so the whole condition is true for every row. The password check is gone because it sits inside the comment. The password field can be left blank or filled with anything.

The room gives the payload as `' OR 1=1 --` and does not name the database engine behind the portal. Its injected query shows a space between `--` and the leftover `'`. That space matters on MySQL, which only treats `--` as a comment when a whitespace or control character follows the second dash. Standard SQL does not need the space. On a MySQL target, end the payload with `-- ` (trailing space) or use the MySQL `#` comment instead (`' OR 1=1 #`).

**Task 2 Q4:** In SQL, what is the name for the -- sequence that tells the database to ignore the rest of a line? `Comment`

# **4. Through the Front Door**

Open the portal with View Site at the top of Task 2. Enter the payload and submit:

```
Username:  ' OR 1=1 --
Password:  (anything)
```

The Query Preview shows the injected query, and the login goes through. The portal only asks whether the query returned a row. It returned every row, and the application logs in as the first one. The room's diagram names that first user as McSkidy.

The admin dashboard holds three things:

1. The flag: `THM{SN34K3D_P45T_TH3_FR0NT_D00R}`.
2. The GET Bandits' Operation Files, a log of the endpoints the crew has hit, including Town Hall records and TBFC portals.
3. A side by side comparison of the vulnerable login query and a parameterised version of it.

```
Portal:    Bank of Wareville Admin Portal (Task 2, View Site)
Username:  ' OR 1=1 --
Password:  (anything)
Result:    Logged in as the first user (McSkidy), admin dashboard
Flag:      THM{SN34K3D_P45T_TH3_FR0NT_D00R}
```

**Task 2 Q2:** What is the flag displayed on the admin dashboard after successfully bypassing the login? `THM{SN34K3D_P45T_TH3_FR0NT_D00R}`

## **4.1 Payload Variants**

This section goes beyond the room and was not run against the portal. The same injection point supports other shapes depending on what the target needs:

| Payload (username field) | Password field | Effect |
|---|---|---|
| `' OR 1=1 --` | anything | Every row matches, logs in as the first user |
| `mcskidy' --` | anything | Comments out the password check for one named account, logs in as `mcskidy` |
| `' OR 1=1 #` | anything | Same as the first, using the MySQL comment character |
| `' OR '1'='1` | `' OR '1'='1` | No comment needed. The quotes balance on their own and both `OR` clauses are true |

The last row needs the payload in both fields. With it in the username field only, `AND` binds tighter than `OR`, so the query becomes `username = '' OR ('1'='1' AND password = '')`, which still requires an empty password to match.

# **5. Parameterised Queries**

The fix the dashboard shows is a parameterised query, also called a prepared statement. The SQL is written with placeholders, sent to the database first, and compiled. The user's input is sent separately and bound to the placeholders as values. An illustrative PHP version using PDO:

```php
$stmt = $pdo->prepare('SELECT * FROM users WHERE username = ? AND password = ?');
$stmt->execute([$_POST['username'], $_POST['password']]);
```

The structure of the query is fixed before the input arrives, so the input cannot change it. Submitting `' OR 1=1 --` now makes the database look for a user whose username is literally the string `' OR 1=1 --`. No such user exists and the login fails. The quote, the `OR` and the comment are all just characters in a value.

The room describes sanitising input as cleaning and checking it so it cannot be treated as code, and recommends parameterised queries as the defence. Going beyond the room: stripping or escaping quotes by hand is the same kind of half fix as hiding the number in Day 09. Filters miss encodings, other comment syntax and injection points that do not need a quote at all. Parameterised queries remove the problem instead of guessing at payloads. The room links the OWASP SQL Injection Prevention Cheat Sheet and points to the SQL Injection Introduction room as the next step.

**Task 2 Q3:** What type of SQL query defence treats user input as data rather than executable code? `Parameterised Queries`

# **6. Findings**

| Finding | Value | Source |
|---|---|---|
| Target | Bank of Wareville Admin Portal | Room (Task 2, View Site) |
| Vulnerable input | Login form username field | Query Preview panel |
| Login query | `SELECT * FROM users WHERE username = '<u>' AND password = '<p>';` | Query Preview panel |
| Flaw | User input concatenated into the SQL string | Quotes break when `'` is typed |
| Payload | `' OR 1=1 --` in username, any password (add a trailing space on MySQL) | Task 2 |
| Resulting query | `SELECT * FROM users WHERE username = '' OR 1=1 -- ' AND password = '';` | Query Preview panel |
| Access gained | Admin dashboard, logged in as the first user in `users` (McSkidy) | Login result, room diagram |
| Flag | `THM{SN34K3D_P45T_TH3_FR0NT_D00R}` | Admin dashboard |
| Attacker artefacts | GET Bandits' Operation Files: endpoints hit, including Town Hall records and TBFC portals | Admin dashboard |
| Fix | Parameterised queries (prepared statements) | Dashboard comparison, Task 2 |

# **Epilogue**

One quote, one always true condition and one comment, and the Bank of Wareville's admin portal opened for anyone who typed them. McSkidy walked in through the same front door the GET Bandits used and came out with their Operation Files. The log tells her where they have been, from the Town Hall records to the TBFC portals. The flag says it plainly. The Bandits sneaked past the front door, and now McSkidy knows where they went next.
