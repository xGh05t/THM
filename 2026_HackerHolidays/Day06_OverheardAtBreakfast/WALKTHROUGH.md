# **Overheard at Breakfast**

Room: https://tryhackme.com/room/hh-overheardatbreakfast-6f01793c (Hacker Holidays 2026, The Byte Lotus Hotel, Day 06)  
Author: `xG//05t`  
Date: August 1, 2026  

> **Note:** Written for educational purposes. Every persona, mailbox, and account in this room is fabricated by the room author for the event.

> **Flag:** `THM{S3creT_Pr0fil3_H4s_b33n_Ident1fi3d}`

# **Summary**

The room provides one artifact, `conversation.png`, a screenshot of a chat between two Byte Lotus guests, `Ponzi - Influencer @L3AK` and `Lambo`. There is no host, no port, and no service. The itinerary states the task plainly: analyse the conversation for identifying details, extract the clues, locate the hidden account, submit the flag.

`Lambo` spends the conversation refusing to give up her social handle. In doing so she gives up two things that are worth more. She names an email address as her preferred contact method, and she describes an account on a service she does not name, adding that the service starts with a `G`.

The service is `Gravatar`. It addresses profiles by a hash of the email rather than by a username, so the address she volunteered as the safe disclosure is the account identifier itself. The flag sits base64 encoded in the profile's `aboutMe` field.

The room places one trap on the path. `Lambo` says she wiped everything, and the current `api.gravatar.com` v3 endpoint agrees, returning `Profile not found`. The legacy endpoint still serves the full record.

# **Attack Chain**

```
conversation.png  (single chat screenshot, no host, no service)
        |
        | read the conversation
        v
  clue 1: LambobyteLotushotel@gmail.com    ("my best way of communication")
  clue 2: unnamed service, "started with a G"
        |
        | free + hosts a profile + links other accounts + starts with G
        v
  service identified: Gravatar
        |
        | Gravatar addresses profiles by md5(lowercase(email))
        v
  d4a5fc5d3128890778667e24617d7cc0
        |
        +--> api.gravatar.com/v3/profiles/<md5>   ->  404 Profile not found   [decoy]
        |
        +--> en.gravatar.com/<md5>.json           ->  200 full profile        [path]
                 |
                 | aboutMe field
                 v
        VEhNe1MzY3JlVF9QcjBmaWwzX0g0c19iMzNuX0lkZW50MWZpM2R9
                 |
                 | base64 -d
                 v
        THM{S3creT_Pr0fil3_H4s_b33n_Ident1fi3d}
```

# **1. Room Access**

Download the attached archive and list it before extracting.

```bash
unzip -l overheard-at-breakfast-*.zip
```

```
  Length      Date    Time    Name
---------  ---------- -----   ----
   161449  2026-07-17 03:29   conversation.png
---------                     -------
   161449                     1 file
```

One file. Extract it and confirm the type.

```bash
mkdir -p ~/thm/overheard && cd ~/thm/overheard
unzip -o ~/Downloads/overheard-at-breakfast-*.zip -d .
file conversation.png
```

```
conversation.png: PNG image data, 1175 x 781, 8-bit/color RGBA, non-interlaced
```

Day 00 of this event hid its clue outside the visible image, so clear that possibility in one pass before committing to a reading approach.

```bash
exiftool conversation.png
binwalk conversation.png
```

`exiftool` returns structural PNG fields only, with no `tEXt`, `iTXt`, or `zTXt` chunks. `binwalk` returns the PNG signature at offset 0 and the `IDAT` zlib stream at `0x5B`, with nothing appended past `IEND`. No metadata, no embedded file.

The payload is in the picture, which matches the story post telling players to read what was said rather than skim it.

# **2. Analyze the Conversation**

Open `conversation.png` in any image viewer and read it. This is the intended method and it is sufficient. The chat runs from 10:53 PM to 11:03 PM and reads as small talk until `Ponzi` asks for a handle.

`Ponzi` at 10:57 PM asks directly:

> i never ended up getting your handle, so that i could possibly tag you next time.

`Lambo` at 11:00 PM declines, and this reply is where the room lives:

> Great to hear, I've been seeing those awesome posts. Yeah nowadays I don't really use much social media...
>
> Though I'm still out there, I used to use this free tool that let me upload my profile and link other media accounts was neat, until I wiped everything. Started with a `G` if I remember correctly.
>
> But if anything this is my best way of communication: `LambobyteLotushotel@gmail.com`

The `G` and the email address are both rendered as inline-code chips, styled the same way, which is the room signalling that both are content rather than chatter.

`Ponzi` closes by confirming they will both be at breakfast, which is the framing device for how the screenshot was taken. It carries nothing further.

# **3. Why Gravatar**

`Lambo` never names the service. She describes it and gives a first letter, which is the whole puzzle. Read the description as a set of constraints.

| What `Lambo` said | What it constrains |
|---|---|
| Free tool | No paid tier required to hold a profile |
| Upload my profile | Hosts an avatar and profile fields |
| Link other media accounts | Aggregates links out to other accounts |
| Started with a `G` | The name begins with G |
| Until I wiped everything | The visible profile has been removed |

The first three rows describe a profile aggregator. The obvious candidates in that category are Linktree, Carrd, Beacons, and Bio.link, and the fourth row eliminates all of them on the first letter. Working the G candidates instead: Google discontinued its public profile product, GitHub hosts code rather than media accounts, and Gumroad sells digital goods. `Gravatar` is the one that matches. It is free, it holds an uploaded avatar and profile fields, and linking out to other accounts is its stated purpose.

The fifth row looks like it closes the door. Section 4 shows why it does not.

**The reason `Gravatar` turns this into a solve is the address.** Most services identify accounts by username, so knowing a service without knowing a handle leaves you nowhere. `Gravatar` is different. It identifies profiles by a hash of an email address, because it exists to serve avatars to any blog or forum that knows only the address you commented with. No handle is required to find the profile.

That is why the two clues interlock. On their own, an email address and a first letter are both dead ends. Together they are an account locator, because `Gravatar` is the service where the email *is* the identifier.

The irony is the point of the room. `Ponzi` asks for a handle and `Lambo` refuses, then offers an email instead as the safer disclosure. She had it backwards. Her handle would have exposed one account she chose and curated. Her email exposes an account she forgot about, on a service she stopped using, whose name she could no longer remember.

# **4. Locate the Hidden Account**

Normalise the address by trimming and lowercasing, then hash it. Legacy endpoints use MD5.

```bash
echo -n 'lambobytelotushotel@gmail.com' | md5sum
```

```
d4a5fc5d3128890778667e24617d7cc0  -
```

> **Note:** `-n` is mandatory. A trailing newline changes the hash and sends you to a profile that does not exist.

Query the current API first so the decoy is on record.

```bash
curl -s -w '\n[HTTP %{http_code}]\n' \
  https://api.gravatar.com/v3/profiles/d4a5fc5d3128890778667e24617d7cc0
```

```
{"error":"Profile not found"}
[HTTP 404]
```

This agrees with `Lambo` saying she wiped everything, and it is where the room expects players to conclude the account is gone and pivot to archive.org. Query the legacy JSON endpoint instead. Appending `.json` to a `Gravatar` profile URL returns the structured record.

```bash
curl -s -L -A 'Mozilla/5.0' \
  https://en.gravatar.com/d4a5fc5d3128890778667e24617d7cc0.json | jq
```

```json
{
  "entry": [
    {
      "hash": "d4a5fc5d3128890778667e24617d7cc0",
      "requestHash": "d4a5fc5d3128890778667e24617d7cc0",
      "profileUrl": "https://gravatar.com/cheerfullysongf28e3c3716",
      "preferredUsername": "cheerfullysongf28e3c3716",
      "thumbnailUrl": "https://1.gravatar.com/avatar/d4a5fc5d3128890778667e24617d7cc0",
      "photos": [
        {
          "value": "https://1.gravatar.com/avatar/d4a5fc5d3128890778667e24617d7cc0",
          "type": "thumbnail"
        }
      ],
      "displayName": "Lambo",
      "pronunciation": "Lam-boh",
      "aboutMe": "Funny thing about email hashes, they follow you places you didn't expect. Glad you found the right corner of the internet! Here is your prize: VEhNe1MzY3JlVF9QcjBmaWwzX0g0c19iMzNuX0lkZW50MWZpM2R9",
      "currentLocation": "Byte Lotus Hotel",
      "profileBackground": {
        "color": "#1a1a2e",
        "opacity": 1,
        "size": 100,
        "primary_color": "#ff4dfd",
        "surface_color": "#16213e"
      },
      "header_image": {
        "fill": "full",
        "size": 100,
        "position_x": 50,
        "position_y": 51,
        "image_id": "d3c241f3c8328135a408744da25b07b2",
        "hide_default_image": false
      }
    }
  ]
}
```

Three fields confirm this is the target. `displayName` is `Lambo`, `currentLocation` is `Byte Lotus Hotel`, and `preferredUsername` is `cheerfullysongf28e3c3716`, the autogenerated handle she never gave `Ponzi`.

Both `gravatar.com/<md5>.json` and `en.gravatar.com/<md5>.json` serve the same document.

# **5. Submit the Flag**

Pull the field carrying the payload.

```bash
curl -s -L -A 'Mozilla/5.0' \
  https://en.gravatar.com/d4a5fc5d3128890778667e24617d7cc0.json \
  | jq -r '.entry[0].aboutMe'
```

The value ends in base64. The `VEhN` prefix decodes to `THM`, which confirms the encoding before you run it.

```bash
echo 'VEhNe1MzY3JlVF9QcjBmaWwzX0g0c19iMzNuX0lkZW50MWZpM2R9' | base64 -d
```

```
THM{S3creT_Pr0fil3_H4s_b33n_Ident1fi3d}
```

Submit `THM{S3creT_Pr0fil3_H4s_b33n_Ident1fi3d}`.

# **Operator Notes**

**The email was never a contact detail.** `Lambo` guards her handle and offers an email instead, treating it as the lower risk disclosure. On any hash addressed service the reverse holds. The address resolves on platforms where the subject never chose a public handle and does not know the profile is reachable.

**Deleting a profile does not unbind the hash.** The v3 API reporting `Profile not found` while the legacy endpoint serves a complete record is the practical lesson. Withdrawal from a provider's current view is not deletion. When a current API returns 404 on OSINT work, walk that provider's older endpoints, bare domain, regional subdomains, and `.json` suffixes before concluding the data is gone.

**Reusable one-liner for this class of pivot.**

```bash
EMAIL='target@example.com'
H=$(echo -n "${EMAIL,,}" | md5sum | cut -d' ' -f1)
curl -s -L -A 'Mozilla/5.0' "https://en.gravatar.com/${H}.json" | jq
```
