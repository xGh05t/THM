# **The Brochure**

Room: https://tryhackme.com/room/hh-thebrochure-081f3e36

Author: `xG//05t`  
Date: Friday, July 24, 2026

> **Disclaimer:** This document is written for educational purposes and covers a sanctioned TryHackMe lab environment. All accounts, personas, and infrastructure referenced here are fictional props created by TryHackMe for the Hacker Holidays 2026 event. Apply nothing in this document to systems or accounts you are not authorized to assess.

> **Note:** Day 0 of the Hacker Holidays 2026 event. Category is OSINT, difficulty easy, 30 points, single flag.

# **Summary**

The room supplies a single PNG brochure for a fictional resort called the Byte Lotus and claims the image carries an AI fingerprint. The framing points an operator toward metadata analysis, and that path is a deliberate dead end. The PNG contains no ancillary text chunks and no appended data. The actual lead is printed in the artwork itself, where three words are visually highlighted against otherwise uniform body text.

Those highlights name the platform and the persona. Pivoting to Instagram produces a resort account that follows exactly one other account, an AI concierge persona named Vera. Vera's three posts carry the flag split into base64 thirds. Two thirds are rendered inside the images and are recoverable without any image processing because Instagram runs OCR on every upload and stores the result as an accessibility `alt` attribute. The final third is not in an image at all and sits in a post caption.

The flag is `THM{V3r@s_aCC0unt_h4s_b33n_f0und!}`.

# **Attack Chain**

```
thebrochure.png (task file)
    |
    +-- exiftool / pngcheck  ->  no tEXt/iTXt/zTXt, no data past IEND  [dead end]
    |
    +-- visual inspection    ->  highlighted words: "trail", "Instagram", "VERA"
            |
            v
    Instagram: @thebytelotusresort  (2 posts, 91 followers, 1 following)
            |
            +-- following list -> @veratheconcierge
                    |
                    +-- bio: "Currently working for Byte Lotus Hotel."
                    +-- following list -> @thebytelotusresort  [closed loop]
                    |
                    +-- post 1 img alt (OCR) -> VEhNe1YzckBzX2FD -> THM{V3r@s_aC
                    +-- post 2 img alt (OCR) -> QzB1bnRfaDRzX2Iz -> C0unt_h4s_b3
                    +-- post 3 caption       -> M25fZjB1bmQhfQ== -> 3n_f0und!}
                            |
                            v
                    THM{V3r@s_aCC0unt_h4s_b33n_f0und!}
```

# **1. Artifact Acquisition and Triage**

The task file downloads as a zip archive containing one image.

```
unzip attachments-1784426010065.zip
```

```
Archive:  attachments-1784426010065.zip
  inflating: thebrochure.png
```

Confirm the container type before assuming anything about it.

```
file thebrochure.png
```

```
thebrochure.png: PNG image data, 726 x 934, 8-bit/color RGBA, non-interlaced
```

Portrait aspect ratio at 726 by 934 is consistent with a flyer or brochure layout rather than a photograph. The RGBA color type means a live alpha channel is present, which is worth noting as a steganography surface to rule out later.

# **2. PNG Structure Analysis**

The room description leans on the phrase "AI fingerprint", which steers an operator toward provenance metadata. Modern generators stamp images through C2PA manifests, the IPTC `DigitalSourceType` value `trainedAlgorithmicMedia`, or plain XMP fields such as `CreatorTool` and `Credit`. Run `exiftool` with unknown, duplicate, and unsafe tag output enabled so nothing is folded or suppressed.

```
exiftool -a -G1 -u -U -e thebrochure.png
```

```
[File]          File Type                       : PNG
[PNG]           Image Width                     : 726
[PNG]           Image Height                    : 934
[PNG]           Bit Depth                       : 8
[PNG]           Color Type                      : RGB with Alpha
[PNG]           Compression                     : Deflate/Inflate
[PNG]           Filter                          : Adaptive
[PNG]           Interlace                       : Noninterlaced
[PNG]           SRGB Rendering                  : Perceptual
[PNG]           Gamma                           : 2.2
[PNG-pHYs]      Pixels Per Unit X               : 3779
[PNG-pHYs]      Pixels Per Unit Y               : 3779
[PNG-pHYs]      Pixel Units                     : meters
```

Nothing beyond structural chunks. `exiftool` will summarize rather than print certain chunk contents and will skip a malformed chunk without complaint, so verify at the container level with `pngcheck` rather than trusting a single tool.

```
pngcheck -vt thebrochure.png
```

```
File: thebrochure.png (1153790 bytes)
  chunk IHDR at offset 0x0000c, length 13
    726 x 934 image, 32-bit RGB+alpha, non-interlaced
  chunk sRGB at offset 0x00025, length 1
  chunk gAMA at offset 0x00032, length 4: 0.45455
  chunk pHYs at offset 0x00042, length 9: 3779x3779 pixels/meter (96 dpi)
  chunk IDAT at offset 0x00057, length 65445
  [... 17 additional IDAT chunks ...]
  chunk IEND at offset 0x119af6, length 0
No errors detected in thebrochure.png (23 chunks, 57.5% compression).
```

Two findings close this branch.

No `tEXt`, `iTXt`, or `zTXt` chunks exist. Those are the only PNG structures that carry textual metadata, and their absence means there is no C2PA manifest, no IPTC block, and no XMP packet in the file.

The `IEND` chunk sits at offset `0x119af6`, which is decimal 1153782. Adding the 4 byte type field and the 4 byte CRC gives 1153790, which matches the file size exactly. No data is appended past the end of the image, so `binwalk` and a tail carve have nothing to recover.

> **Note:** The RGBA alpha channel makes `zsteg -a` and an alpha plane extract reasonable next steps on a PNG of this type. Both were held in reserve and neither was needed. The room is rated easy and the intended path does not involve bit plane analysis.

# **3. Visual Inspection of the Brochure**

With the container ruled out, the payload has to be in the rendered pixels. Open the image.

```
display thebrochure.png
```

The artwork is a resort brochure for "BYTE LOTUS RESORTS" carrying an event date of Monday, July 27, which matches the Hacker Holidays public launch. The generated quality of the artwork is the AI fingerprint the room description refers to. It is flavor text, not an artifact to extract.

The operational content is in the typography. Three words are rendered in a gold accent color against body text that is otherwise uniform teal or cream.

| Location | Text | Highlighted word |
|---|---|---|
| Tagline | "A polished first impression can still leave a trail." | `trail` |
| Left info card | "Some things aren't posted. Some clues are. Find us on Instagram or not." | `Instagram` |
| Right info card | "CONCIERGE VERA can assist you with further information." | `VERA` |

The footer reinforces the theme with "LUXURY. SIGNALS. SECRETS." and "Some stays leave a signal."

Three pieces of tasking come out of this. The platform is Instagram. A persona named `VERA` is in scope. The phrase "Some things aren't posted, some clues are" instructs the operator to disregard the feed grid and work the parts of a profile that are not feed posts, which means bio text, link in bio, story highlights, the tagged tab, follower and following lists, and accessibility metadata.

# **4. Platform Pivot to Instagram**

Search engine enumeration returns nothing usable. The event personas were created within weeks of the room going live, Instagram blocks automated fetching through `robots.txt`, and profile pages of this age are not indexed. Both a direct fetch and keyword searches against the handle returned only unrelated real world resorts.

The account is located by searching inside Instagram directly for the resort name.

```
https://www.instagram.com/thebytelotusresort/
```

```
thebytelotusresort
The Byte Lotus Resort
2 posts
91 followers
1 following
```

Confirm the account is the genuine prop and not a lookalike by checking that the grid contains the exact brochure image issued as the task file. It does, alongside one additional resort render.

> **Note:** Collection was performed from a browser session authenticated to Instagram. A logged out session hides follower and following lists, which is where this room's pivot lives, so an authenticated view is required. Use a research account whose handle carries no correlation to competition or professional identity. A collection account named after an existing public handle defeats the purpose of having one.

# **5. Connection Graph Traversal**

A brand account following exactly one other account is the anomaly the room is built around. Open the following list.

```
Following
    veratheconcierge    Vera
```

> **Note:** Instagram appends a "Suggested for you" block below the real entries in this modal. Those are unrelated live accounts injected by the recommendation engine and are not part of the room. Truncate the list at the first "Suggested for you" marker before reading it.

Pivot to the concierge persona.

```
https://www.instagram.com/veratheconcierge/
```

```
veratheconcierge
Vera
3 posts
89 followers
1 following
Currently working for Byte Lotus Hotel.
```

The bio confirms the employment relationship to the resort. Enumerate her following list to continue the chain.

```
Following
    thebytelotusresort    The Byte Lotus Resort
```

The graph is a closed two node loop. Vera follows the resort and the resort follows Vera, and neither follows anything else. The connection graph terminates here, which means the remaining content is in the posts rather than in further relationships.

# **6. Flag Extraction from Accessibility Metadata**

Vera's three posts render base64 text over a sunset gradient. Reading the strings off screen by eye is error prone, and it is unnecessary. Instagram runs OCR against every uploaded image and stores the result in the `alt` attribute of the rendered `img` element to support screen readers. That attribute is plain text in the DOM.

Pulling the `alt` values from the profile grid returns the following.

```
Photo by Vera on July 15, 2026. May be a graphic of crossword puzzle, pie,
poster and text that says 'VEhNe1Y VEhNe1YzckBzX2FD'.

Photo by Vera on July 15, 2026. May be a graphic of crossword puzzle,
poster, twilight and text that says 'QzB1bnRfaDRzX2Iz'.

Photo by Vera on July 15, 2026. May be a graphic of crossword puzzle and text.
```

The first value contains an OCR stutter where the engine repeated a leading fragment. The usable string is the longer complete one, `VEhNe1YzckBzX2FD`.

The third post produced no text in its `alt` value, so open that post directly.

```
https://www.instagram.com/p/Da0rjiJkTjN/
```

```
veratheconcierge
Part 3
- M25fZjB1bmQhfQ==
```

The third fragment was never rendered into an image. It sits in the caption, which is why the OCR pass returned nothing for that post and why an operator working only from the visible grid would stall here.

Decode the three fragments in post order.

```
for s in VEhNe1YzckBzX2FD QzB1bnRfaDRzX2Iz M25fZjB1bmQhfQ==; do
    printf '%s -> ' "$s"
    echo -n "$s" | base64 -d
    echo
done
```

```
VEhNe1YzckBzX2FD -> THM{V3r@s_aC
QzB1bnRfaDRzX2Iz -> C0unt_h4s_b3
M25fZjB1bmQhfQ== -> 3n_f0und!}
```

Concatenate in order.

```
{ echo -n VEhNe1YzckBzX2FD | base64 -d
  echo -n QzB1bnRfaDRzX2Iz | base64 -d
  echo -n M25fZjB1bmQhfQ== | base64 -d
}
```

```
THM{V3r@s_aCC0unt_h4s_b33n_f0und!}
```

The assembled plaintext reads "Vera's account has been found", which confirms correct fragment ordering.

# **7. Flag**

| Question | Answer |
|---|---|
| What is the flag? | `THM{V3r@s_aCC0unt_h4s_b33n_f0und!}` |

# **Tradecraft Notes**

The container analysis branch is a deliberate misdirection. The phrase "AI fingerprint" reads as a provenance metadata prompt, and an operator who trusts that framing will spend the full 20 minute room budget on `exiftool`, `c2patool`, `zsteg`, and `binwalk` against a file that has never held any of it. Rule the container out with two commands, then look at the image.

The reusable technique is the accessibility metadata read. Instagram, Facebook, and LinkedIn all generate OCR derived `alt` text for uploaded images and expose it in the DOM. Any text baked into a target's image is therefore recoverable as a string without downloading the image or running an OCR engine locally. This scales across a target's entire post history through the rendered page and is faster than visual review.

The second reusable point is that a caption is not a post body and is not covered by an image scrape. Fragment three was invisible to every technique applied to the images. Enumerate captions, comments, alt text, bios, and highlight titles as separate collection surfaces rather than treating a profile as one blob.
