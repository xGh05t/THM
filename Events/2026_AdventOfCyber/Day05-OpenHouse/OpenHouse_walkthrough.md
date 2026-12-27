# **Day 05: Open House**
Room: https://tryhackme.com/room/osint-aoc2026-ux3m6ejgdy

**Author:** xG//05t\
**Date:** December 5, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment against the room's Wareville Gazette web server at `10.67.149.187`.

> **Note:** Task 1 (`Everybody Got the Same Email`) and Task 3 (`What the Town Gave Away`) are story content with no questions. Task 1 is summarized under The Story and Task 3 closes out the document.

# **The Story**

The phishing email that hit Wareville was not a generic scam. Every resident received one, and every copy was tailored: the baker's named her bakery, and the harbourmaster's knew which boat he owned. The whole town clicked because each message read like it came from someone who knew them. McSkidy suspects nobody had to break into anything to learn those details. The town published them itself, one page and one post at a time. To prove it, she opens a browser and looks at Wareville the way an attacker would.

The room's learning objectives:

1. Understand what OSINT is and why attackers start there.
2. Find pages a website did not intend you to visit.
3. Read the hidden details stored inside a file.
4. Follow a username to the person behind it.

# **Summary**

Day 05 is a passive OSINT room against the Wareville Gazette website. The public `staff.html` page gives every newsroom employee's name, role and email address, which also reveals the `firstname.lastname@gazette.thm` email format. `robots.txt` tells crawlers to skip `/archive/`, which advertises the one directory the site owner wanted hidden. The archive is an unlinked internal contributor page that maps staff to their byline handles, adds personal biographies, and hosts the Gazette's 2025 Annual Report PDF. `pdfinfo` and `exiftool` both show the report's `Author` field as `jfrostwood`, and the archive ties that handle to Features Editor Jamie Frostwood.

| Task | Question | Answer |
|---|---|---|
| 2: Looking Up Wareville | What is the name of the file that tells search engines which pages to skip? | `robots.txt` |
| 2: Looking Up Wareville | Which username is stored in the report's metadata? | `jfrostwood` |
| 2: Looking Up Wareville | Which member of Gazette staff does that username belong to? | `Jamie Frostwood` |

# **Attack Chain**

```
Read the public staff page                  staff.html -> names, roles, first.last@gazette.thm
          |
          v
Check crawler directives                    robots.txt -> Disallow: /archive/
          |
          v
Browse the disallowed path                  /archive/ -> byline handles, bios, filed documents
          |
          v
Download the filed report                   WarevilleGazetteAnnualReport2025.pdf
          |
          v
Extract document metadata                   pdfinfo / exiftool -> Author: jfrostwood
          |
          v
Pivot handle to person                      jfrostwood -> Jamie Frostwood, Features Editor
```

# **1. The Public Staff Page**

The Gazette publishes its newsroom roster at `http://10.67.149.187/staff.html`:

| Name | Role | Email |
|---|---|---|
| Marguerite Holloway | Editor | `marguerite.holloway@gazette.thm` |
| Jamie Frostwood | Features Editor | `jamie.frostwood@gazette.thm` |
| Priya Danniston | Harbour Correspondent | `priya.danniston@gazette.thm` |
| Ade Marchetti | Business Desk | `ade.marchetti@gazette.thm` |
| Tomas Bell | Photography | `tomas.bell@gazette.thm` |
| Nell Okonkwo | Subscriptions | `nell.okonkwo@gazette.thm` |

Below the table the page also lists the newsdesk phone line, `01632 960118`, and the footer gives the office address, 4 Harbour Row, Wareville.

Six addresses is a target list on its own. The consistent `firstname.lastname@gazette.thm` pattern is worth more, because it lets an attacker build a valid address for any Gazette employee whose name turns up elsewhere.

# **2. robots.txt**

`robots.txt` sits at the web root and tells search engine crawlers which paths to index and which to skip.

```bash
curl http://10.67.149.187/robots.txt
```

```
User-agent: *
Allow: /
Disallow: /archive/
```

The file is a request to well behaved crawlers, not an access control. Anyone can read it, and every `Disallow` line is a pointer to content the owner would rather not have found. Here it names a single directory, `/archive/`.

**Task 2 Q1:** What is the name of the file that tells search engines which pages to skip? `robots.txt`

# **3. The Contributor Archive**

`http://10.67.149.187/archive/` loads without authentication. The page describes itself as an internal newsdesk reference that is not linked from the public site, and its source carries `<meta name="robots" content="noindex">` as a second request to keep it out of search results. Neither control stops a direct visit. The page holds three things an attacker wants.

## **3.1 Byline Handles**

The copy system and filed documents use byline handles, and the archive lists them against each contributor:

| Handle | Name | Bio details |
|---|---|---|
| `mholloway` | Marguerite Holloway | Editor since 2011, came from the regional desk, lives on the harbour road |
| `jfrostwood` | Jamie Frostwood | Writing for the Gazette since 2019, features desk since 2023; covers the town council, harbour redevelopment and winter markets; keen sea swimmer, reluctant cyclist |
| `pdanniston` | Priya Danniston | Covers the harbour and fishing fleet, joined in 2022 |
| `amarchetti` | Ade Marchetti | Covers business and the local economy, compiles the annual circulation figures |

The handles follow a second naming convention: first initial plus surname, lowercase. Combined with the email format from `staff.html`, any staff name now converts to both a handle and an email address in the Gazette's formats.

## **3.2 Pretext Material**

The bios are the raw material for the personalised emails in the story. A home street, beat coverage, hobbies and tenure are exactly the details that make a lure read as if it came from a colleague or a contact. A message to Jamie about the harbour redevelopment or the winter markets, or to Ade about circulation figures, matches the work each of them does every day.

## **3.3 Filed Documents**

The archive also hosts board papers and circulation reports. One is linked: `Annual Report 2025 (PDF)`, served from `/archive/WarevilleGazetteAnnualReport2025.pdf`.

# **4. Document Metadata**

Office applications write document properties (author, creating software, timestamps) into every file they save, and exporting to PDF carries them along. The page content gives no hint of them.

`pdfinfo` from `poppler-utils` prints the PDF Info dictionary:

```bash
pdfinfo WarevilleGazetteAnnualReport2025.pdf
```

```
Title:           The Wareville Gazette - Annual Report 2025
Subject:         Circulation and readership review
Keywords:        
Author:          jfrostwood
Creator:         Microsoft Word
Producer:        Microsoft Word
CreationDate:    Fri Nov 14 04:42:17 2025 EST
ModDate:         Fri Nov 14 04:42:17 2025 EST
Custom Metadata: no
Metadata Stream: no
Tagged:          no
UserProperties:  no
Suspects:        no
Form:            none
JavaScript:      no
Pages:           1
Encrypted:       no
Page size:       595.276 x 841.89 pts (A4)
Page rot:        0
File size:       2433 bytes
Optimized:       no
PDF version:     1.3
```

`exiftool` reads the same fields and adds filesystem details:

```bash
exiftool WarevilleGazetteAnnualReport2025.pdf
```

```
ExifTool Version Number         : 13.55
File Name                       : WarevilleGazetteAnnualReport2025.pdf
Directory                       : .
File Size                       : 2.4 kB
File Modification Date/Time     : 2026:12:05 18:29:02-05:00
File Access Date/Time           : 2026:12:05 18:29:20-05:00
File Inode Change Date/Time     : 2026:12:05 18:29:11-05:00
File Permissions                : -rw-rw-r--
File Type                       : PDF
File Type Extension             : pdf
MIME Type                       : application/pdf
PDF Version                     : 1.3
Linearized                      : No
Author                          : jfrostwood
Create Date                     : 2025:11:14 09:42:17+00:00
Creator                         : Microsoft Word
Modify Date                     : 2025:11:14 09:42:17+00:00
Producer                        : Microsoft Word
Subject                         : Circulation and readership review
Title                           : The Wareville Gazette - Annual Report 2025
Trapped                         : False
Page Mode                       : UseNone
Page Count                      : 1
```

What the metadata gives up:

| Field | Value | Intelligence |
|---|---|---|
| `Author` | `jfrostwood` | Account name of whoever wrote the document |
| `Creator` / `Producer` | `Microsoft Word` | Software the file reports it was made with |
| `CreateDate` | `2025:11:14 09:42:17+00:00` | When the report was written |

The two timestamps are the same instant. `pdfinfo -rawdates` shows the value stored in the file:

```bash
pdfinfo -rawdates WarevilleGazetteAnnualReport2025.pdf | grep Date
```

```
CreationDate:    D:20251114094217+00'00'
ModDate:         D:20251114094217+00'00'
```

The stored value is UTC. Plain `pdfinfo` converts it to the analyst box's local zone (`04:42:17 EST`) and `exiftool` prints it with its offset (`09:42:17+00:00`). The `File Modification` and `File Access` lines in the `exiftool` output describe the local copy on the Kali box, not the original document.

> **Note:** `Metadata Stream: no` means the file has no XMP packet, and `Custom Metadata: no` means the Info dictionary holds only standard keys. Everything recovered here comes from those standard Info dictionary fields. Documents with an XMP stream can also carry editing history, tool versions and additional names, which `exiftool` reads as well.

**Task 2 Q2:** Which username is stored in the report's metadata? `jfrostwood`

# **5. Handle to Person**

`jfrostwood` matches a byline handle in the archive. That entry belongs to Jamie Frostwood, listed on `staff.html` as Features Editor at `jamie.frostwood@gazette.thm`.

```
WarevilleGazetteAnnualReport2025.pdf
  Author: jfrostwood
        |
        v
/archive/        jfrostwood -> Jamie Frostwood (features desk since 2023, sea swimmer)
        |
        v
staff.html       Jamie Frostwood -> Features Editor, jamie.frostwood@gazette.thm
```

One metadata field from one PDF now resolves to a full profile: name, role, email, beat, tenure and hobbies. That is a complete spear phishing target package assembled without sending a single packet the site would not serve to any visitor.

**Task 2 Q3:** Which member of Gazette staff does that username belong to? `Jamie Frostwood`

# **6. Faster Routes**

The whole chain runs from a terminal. Pull the crawler directives, then mirror every PDF linked from the archive:

```bash
curl -s http://10.67.149.187/robots.txt
wget -e robots=off -r -l1 -nd -A pdf http://10.67.149.187/archive/
```

`-r -l1` follows links one level deep, `-nd` drops the files in the current directory instead of recreating the site tree, and `-A pdf` keeps only PDFs. `wget` obeys `robots.txt` during recursive downloads, so `-e robots=off` keeps a `Disallow` line from blocking the crawl. On this box the download also works without it because the `Allow: /` line comes first, but a site that only lists `Disallow: /archive/` returns nothing unless the flag is set.

Pull just the author field from every document in the directory:

```bash
exiftool -Author *.pdf
```

Search the archive page for the recovered handle to confirm the pivot:

```bash
curl -s http://10.67.149.187/archive/ | grep -i -A2 jfrostwood
```

```
<p><span class="handle">jfrostwood</span></p>
<p>Jamie Frostwood has written for the Gazette since 2019 and took over the features
desk in 2023. Covers the town council, the harbour redevelopment, and the winter
```

# **7. Command Reference**

Commands covered in this walkthrough, mapped to the room's objectives:

| Objective | Command | Purpose |
|---|---|---|
| Find pages a site did not intend you to visit | `curl <url>/robots.txt` | Read crawler directives for disallowed paths |
| Find pages a site did not intend you to visit | `wget -e robots=off -r -l1 -nd -A pdf <url>` | Download every PDF linked from a page |
| Read hidden details inside a file | `pdfinfo <file>` | Print the PDF Info dictionary |
| Read hidden details inside a file | `pdfinfo -rawdates <file>` | Print dates exactly as stored in the file |
| Read hidden details inside a file | `exiftool <file>` | Print all embedded metadata plus file properties |
| Read hidden details inside a file | `exiftool -Author <files>` | Print a single tag across many files |
| Follow a username to a person | `curl <url> \| grep -i <handle>` | Search a page for a recovered handle |

# **Epilogue**

Nobody in Wareville did anything reckless. The Gazette published a staff page because newspapers do, someone uploaded an old report without checking what was inside it, and someone else kept using the username they had used since school. Each decision was reasonable alone. Together they wrote the email that emptied the town.

McSkidy points out the difference between OSINT and the vulnerabilities later in the event: there is no patch that un-publishes a staff page. The only defence is knowing what goes out, stripping metadata from files before they are published, and treating anything posted online as out of your control the moment it goes up. She knows how the bandits got in. Next she wants to know who they are.
