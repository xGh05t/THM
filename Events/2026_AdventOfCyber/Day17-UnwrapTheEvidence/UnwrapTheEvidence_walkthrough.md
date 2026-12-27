# **Day 17: Unwrap the Evidence**
Room: https://tryhackme.com/room/digitalforensics-aoc2026-0hl4xr6ed8

**Author:** xG//05t\
**Date:** December 17, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment. The files, addresses and coordinates below belong to the room's fictional Wareville scenario.

> **Note:** Day 17 is a file forensics room. All work happens on the single evidence file `grid_dump` in `~/Desktop` on the lab machine (`ubuntu@tryhackme`). Output below is from the solve; `[...]` marks trimmed lines.

# **The Story**

The GET Bandits have cut the power across Wareville, and McSkidy's SOC hall is running on a dying backup generator. In the dark she recovers one file the Bandits left behind on a machine at the power grid. It has no extension, it is named `grid_dump`, and nothing will open it.

That file is the only lead. Somewhere inside it is the intel McSkidy needs to strike back and get the lights on again. The job is to bring the file back to life, read what it remembers about itself, and dig out whatever the Bandits buried in it.

The room's learning objectives:

1. Understand how a computer really identifies a file, and why a file can appear "broken".
2. Repair a corrupted file by hand and open it.
3. Read the hidden information a file remembers about itself.
4. Uncover and extract data secretly hidden inside a file.

# **Summary**

Day 17 works a single damaged evidence file end to end. Task 2 identifies the file by its magic bytes. `file` reports the raw evidence as `data` because the Bandits overwrote its first three bytes; the intact `JFIF` marker behind them gives the file away as a JPEG, and restoring the signature `FF D8 FF` with `hexedit` revives a 1200x924 image that opens on the operation name, `OPERATION-BLACKOUT`. Task 3 reads the EXIF block with `exiftool`: the photo was taken `2026:12:15 03:47:22`, and its GPS tags (`51 deg 30' 26.64" N, 0 deg 7' 40.08" W`) convert to `51.507400, -0.127800`, central London. Task 4 goes after the payload. The last readable line in the file is `GETBandits note: vault key is bl4ck0ut`, `binwalk` finds an encrypted ZIP at offset `600587` holding `orders.txt`, and `unzip` with the vault key recovers the Bandits' orders: their C2 server is `10.10.13.37`, and disabling the grid lockout restores power.

| Task | Question | Answer |
|---|---|---|
| 2: Bringing the Evidence Back to Life | When you first run the file command on the evidence (before repairing it), what does the system report the file type as? | `data` |
| 2: Bringing the Evidence Back to Life | What type of file is the evidence? | `JPEG` |
| 2: Bringing the Evidence Back to Life | What is the full magic byte signature (in hex) you restored to revive the evidence file? | `FF D8 FF` |
| 2: Bringing the Evidence Back to Life | What did the bandits name this operation? | `OPERATION-BLACKOUT` |
| 3: What the File Remembers | What is the original date and time the grid_dump photo was taken? | `2026:12:15 03:47:22` |
| 3: What the File Remembers | Paste the GPS coordinates into a mapping service. Which city do they point to? | `London` |
| 4: The Bandits' Hidden Stash | What password did you find hidden inside the file? | `bl4ck0ut` |
| 4: The Bandits' Hidden Stash | According to the binwalk output, what type of file is hidden inside the image? | `ZIP` |
| 4: The Bandits' Hidden Stash | According to the recovered note, what is the IP address of the GET Bandits' control server? | `10.10.13.37` |
| 4: The Bandits' Hidden Stash | According to the note, what must be disabled to restore the power? | `grid lockout` |

# **Attack Chain**

```
Defense Evasion (T1036.008)           JPEG signature overwritten so the
                                      file reads as "data" and will not open
          |
          v
Defense Evasion (T1027.003)           Encrypted ZIP appended after the
Collection (T1560.001)                JPEG image data at offset 600587
                                      Contents: orders.txt (75 bytes)
                                      Trailer: "vault key is bl4ck0ut"
          |
          v
Forensic Recovery (SOC)               file / xxd   -> data, JFIF still visible
                                      hexedit      -> FF D8 FF restored
                                      exiftool     -> 2026:12:15 03:47:22
                                                      51.507400, -0.127800 (London)
                                      strings      -> bl4ck0ut, orders.txt
                                      binwalk      -> ZIP at 0x92A0B
                                      unzip        -> orders.txt
          |
          v
Intel Recovered                       Operation: OPERATION-BLACKOUT
                                      C2 server: 10.10.13.37
                                      Restore power: disable grid lockout
```

# **1. How a Computer Identifies a File**

A file extension is a label for humans and for the desktop's "open with" logic. It says nothing reliable about what is inside. The bytes are what count. Almost every file format starts with a fixed byte sequence, its magic bytes or file signature, and tools like `file` read those first bytes to decide what they are looking at.

| Format | Magic bytes (hex) | Readable marker |
|---|---|---|
| JPEG | `FF D8 FF` | `JFIF` / `Exif` a few bytes in |
| PNG | `89 50 4E 47` | `PNG` |
| PDF | `25 50 44 46` | `%PDF` |
| ZIP | `50 4B 03 04` | `PK` |

Two things follow from this:

1. Renaming `photo.jpg` to `photo.txt` changes nothing about the file. `file` still calls it a JPEG.
2. Damaging the first few bytes breaks the file for every program that checks the signature, even though the rest of the image is untouched. That is the Bandits' trick.

# **2. Bringing the Evidence Back to Life**

## **2.1 Identify the Evidence**

```
cd ~/Desktop
file grid_dump
```

```
grid_dump: data
```

`data` is what `file` reports when the leading bytes match no signature it knows. It is not a file type; it is `file` saying it cannot tell.

**Task 2 Q1:** When you first run the file command on the evidence (before repairing it), what does the system report the file type as? `data`

## **2.2 Read the Header**

Look at the first bytes directly:

```
xxd grid_dump | head -2
```

`xxd` prints the offset, the bytes in hex, and the readable ASCII on the right. The first three bytes at offset `0x00` are wrong. Everything after them is intact, and the ASCII column shows `JFIF` at offset 6. That string only appears in the APP0 segment of a JPEG, so the file is a JPEG with its signature knocked off.

The header layout, confirmed after repair by `binwalk` placing the EXIF TIFF header at offset 30 (`0x1E`):

| Offset | Bytes | Meaning |
|---|---|---|
| `0x00` | `FF D8` | SOI, start of image (damaged by the Bandits) |
| `0x02` | `FF E0` | APP0 marker (first byte damaged), 16 byte JFIF segment |
| `0x06` | `4A 46 49 46 00` | `JFIF\0`, version 1.01 |
| `0x14` | `FF E1` | APP1 marker, holds the EXIF block |
| `0x18` | `45 78 69 66 00 00` | `Exif\0\0` |
| `0x1E` | `4D 4D 00 2A` | TIFF header, `MM` = big-endian (Motorola) |

**Task 2 Q2:** What type of file is the evidence? `JPEG`

## **2.3 Restore the Signature**

```
hexedit grid_dump
```

The cursor starts on the first byte at offset `0x00` in the hex column. Type the correct signature over the damaged bytes:

```
FFD8FF
```

`Ctrl+X` exits, `Y` saves. `Ctrl+C` quits without saving if something goes wrong.

The same fix without an editor, writing three bytes at offset 0 without truncating the file:

```
printf '\xff\xd8\xff' | dd of=grid_dump bs=1 seek=0 count=3 conv=notrunc
```

Check the result:

```
file grid_dump
```

```
grid_dump: JPEG image data, JFIF standard 1.01, [...]
```

> **Note:** The repair was made in place. That rewrote the file system timestamps: `exiftool` later shows `File Modification Date/Time 2026:12:18 02:25:31+00:00`, which is the `hexedit` save, not anything the Bandits did. On a real case, hash the original and repair a copy (`cp grid_dump grid_dump_repaired.jpg`) so the evidence stays as recovered. The EXIF timestamps inside the file are unaffected either way.

**Task 2 Q3:** What is the full magic byte signature (in hex) you restored to revive the evidence file? `FF D8 FF`

## **2.4 Open It**

With the signature back, the image opens in the desktop image viewer, or from the terminal:

```
xdg-open grid_dump
```

The repaired image is an isometric illustration of a power station: a red brick generating plant with a striped chimney, two cooling towers, transmission pylons and a fenced substation. Along the bottom edge, in red italic text, the Bandits stamped the name of the job: `OPERATION-BLACKOUT`. The name is drawn into the pixels, so it shows up only when the image is viewed. `exiftool` and `strings` never see it, which is why the header repair has to come first.

**Task 2 Q4:** What did the bandits name this operation? `OPERATION-BLACKOUT`

# **3. What the File Remembers**

## **3.1 EXIF Metadata**

Cameras and phones write EXIF metadata into every JPEG they produce: device settings, the time the shot was taken, and on GPS equipped devices, where. None of it shows when the picture is viewed. All of it travels with the file unless someone strips it.

```
exiftool grid_dump
```

```
ExifTool Version Number         : 12.76
File Name                       : grid_dump
Directory                       : .
File Size                       : 601 kB
File Modification Date/Time     : 2026:12:18 02:25:31+00:00
File Access Date/Time           : 2026:12:18 02:25:34+00:00
File Inode Change Date/Time     : 2026:12:18 02:25:31+00:00
File Permissions                : -rw-rw-r--
File Type                       : JPEG
File Type Extension             : jpg
MIME Type                       : image/jpeg
JFIF Version                    : 1.01
Exif Byte Order                 : Big-endian (Motorola, MM)
X Resolution                    : 0
Y Resolution                    : 0
Resolution Unit                 : None
Y Cb Cr Positioning             : Centered
Exif Version                    : 0232
Date/Time Original              : 2026:12:15 03:47:22
Components Configuration        : Y, Cb, Cr, -
Flashpix Version                : 0100
Color Space                     : Uncalibrated
GPS Version ID                  : 2.3.0.0
GPS Latitude Ref                : North
GPS Longitude Ref               : West
Image Width                     : 1200
Image Height                    : 924
Encoding Process                : Baseline DCT, Huffman coding
Bits Per Sample                 : 8
Color Components                : 3
Y Cb Cr Sub Sampling            : YCbCr4:4:4 (1 1)
Image Size                      : 1200x924
Megapixels                      : 1.1
GPS Latitude                    : 51 deg 30' 26.64" N
GPS Longitude                   : 0 deg 7' 40.08" W
GPS Position                    : 51 deg 30' 26.64" N, 0 deg 7' 40.08" W
```

The record is thin. No `Make`, no `Model`, no software tag, zero resolution, and a single timestamp field. A real camera writes far more than this. The block carries only what the scenario needs: a timestamp and a location.

The three groups of fields tell different stories:

| Field | Source | Meaning |
|---|---|---|
| `File Modification` / `Access` / `Inode Change` | File system | When the file was touched on this machine. Here, the `hexedit` repair on 2026-12-18 02:25 UTC |
| `Date/Time Original` | EXIF, inside the file | When the shot was taken, per the device clock |
| `GPS Latitude` / `GPS Longitude` + `Ref` tags | EXIF, inside the file | Where the shot was taken |

## **3.2 When**

Filter to the one field:

```
exiftool -DateTimeOriginal grid_dump
```

```
Date/Time Original              : 2026:12:15 03:47:22
```

The Bandits were active at 03:47 on December 15, the middle of the night. EXIF stores no time zone here (no `OffsetTimeOriginal` tag), so the value is the device's local clock.

**Task 3 Q1:** What is the original date and time the grid_dump photo was taken? `2026:12:15 03:47:22`

## **3.3 Where**

By default `exiftool` prints GPS in degrees, minutes and seconds. `-c "%.6f"` switches to decimal degrees, which is what a map search box wants:

```
exiftool -GPSPosition -c "%.6f" grid_dump
```

```
GPS Position                    : 51.507400 N, 0.127800 W
```

The conversion is degrees + minutes/60 + seconds/3600:

| Axis | DMS | Decimal |
|---|---|---|
| Latitude | `51 deg 30' 26.64" N` | 51 + 30/60 + 26.64/3600 = `51.507400` |
| Longitude | `0 deg 7' 40.08" W` | 0 + 7/60 + 40.08/3600 = `0.127800` |

To make it map ready, write it as `latitude, longitude` and turn the hemisphere letters into signs. North and East stay positive; South and West take a minus:

```
51.507400, -0.127800
```

Dropped into Google Maps, the pin lands in central London at Charing Cross, beside Trafalgar Square. Those are the coordinates commonly given for London itself.

> **Note:** London sits almost on the prime meridian, so dropping the minus only moves the pin about 18 km east and it stays inside Greater London. The mistake hides itself here. For a location farther from 0 degrees, a missing sign puts the pin in another country.

**Task 3 Q2:** Paste the GPS coordinates into a mapping service. Which city do they point to? `London`

# **4. The Bandits' Hidden Stash**

## **4.1 Read the Text**

`strings` pulls every run of printable characters out of a binary file. In an image that is mostly noise, plus anything stored as plain text: metadata fields, file names, and anything the Bandits slipped in.

```
strings grid_dump
```

```
[...]
$~zM
]K^JQ
orders.txtUT
]jux
,]l*!
""X>
L7HD
orders.txtUT
]jux
GETBandits note: vault key is bl4ck0ut
```

Three things stand out in the tail of the output:

1. `orders.txt` appears twice. A ZIP stores each entry's name once in its local file header and again in the central directory at the end of the archive. JPEG pixel data has no reason to contain a filename.
2. The `UT` and `ux` right after it are ZIP extra field IDs (`0x5455` extended timestamp, `0x7875` Unix UID/GID). Info-ZIP `zip` writes both on Unix-like systems (Linux, macOS), so the archive was built with the `zip` command rather than a Windows tool. The tab after the first `UT` is the field's length byte, `0x09`: the local header copy carries modification and access times (9 bytes), the central directory copy only the modification time (5 bytes, not printable).
3. The very last line is the Bandits' own note to themselves: `GETBandits note: vault key is bl4ck0ut`. It sits after the archive, at the tail of the file.

> **Note:** ZIP encryption covers file contents, not file names. Both copies of `orders.txt` are in plain text, so `strings` reads the name of an encrypted file even when its contents are locked.

**Task 4 Q1:** What password did you find hidden inside the file? `bl4ck0ut`

## **4.2 Find the Payload**

`binwalk` scans a file for known signatures at every offset, not only at the start, and reports anything embedded:

```
binwalk grid_dump
```

```
DECIMAL       HEXADECIMAL     DESCRIPTION
--------------------------------------------------------------------------------
0             0x0             JPEG image data, JFIF standard 1.01
30            0x1E            TIFF image data, big-endian, offset of first image directory: 8
600587        0x92A0B         Zip archive data, encrypted at least v2.0 to extract, compressed size: 86, uncompressed size: 75, name: orders.txt
600837        0x92B05         End of Zip archive, footer length: 22
```

Reading it line by line:

| Offset | Hit | Meaning |
|---|---|---|
| `0` | JPEG, JFIF 1.01 | The repaired image itself |
| `30` (`0x1E`) | TIFF, big-endian | The EXIF block inside APP1. EXIF is a TIFF structure, so `binwalk` sees it as one. Part of the photo, not a hidden file |
| `600587` (`0x92A0B`) | ZIP local file header | `orders.txt`, encrypted, 75 bytes of plaintext |
| `600837` (`0x92B05`) | ZIP end of central directory | 22 byte footer, so no archive comment (a comment raises the footer length and `binwalk` prints it). The vault key line sits after the footer as trailing data |

Everything ahead of offset `600587` is the image, and the archive starts there; `unzip` counts the same 600587 bytes in front of it below. Image viewers stop reading at the JPEG end of image marker (`FF D9`), so the picture displays normally with the archive riding along behind it.

`encrypted at least v2.0 to extract` is traditional PKWARE encryption (ZipCrypto). It prefixes each entry with a 12 byte encryption header, so the 86 byte stored size is 74 bytes of deflated data plus that header. The `inflating` line in the `unzip` output confirms the entry is deflated; a stored entry shows `extracting` instead.

**Task 4 Q2:** According to the binwalk output, what type of file is hidden inside the image? `ZIP`

## **4.3 Extract It**

`unzip` locates an archive by reading its central directory from the end of the file, so it handles the JPEG bytes in front of the ZIP and extracts straight from the image. It warns about the leading data, then prompts for the password:

```
unzip grid_dump
```

```
Archive:  grid_dump
warning [grid_dump]:  600587 extra bytes at beginning or within zipfile
  (attempting to process anyway)
[grid_dump] orders.txt password:
  inflating: orders.txt
```

The `600587 extra bytes` is the entire JPEG in front of the archive, the same offset `binwalk` reported for the ZIP header. The password at the prompt is the vault key, `bl4ck0ut`.

Non-interactive, the password goes on the command line:

```
unzip -P bl4ck0ut grid_dump
```

> **Note:** A password passed with `-P` lands in shell history and shows in the process list while `unzip` runs. Answering the interactive prompt, as done here, keeps it out of both.

`binwalk` can carve the archive out as well. It saves the ZIP under its hex offset, still encrypted, so the vault key is needed either way:

```
binwalk -e grid_dump
unzip -P bl4ck0ut _grid_dump.extracted/92A0B.zip
```

## **4.4 The Orders**

```
cat orders.txt
```

```
GET Bandits C2 server: 10.10.13.37 | disable grid lockout to restore power
```

74 characters plus a newline, matching the 75 byte uncompressed size `binwalk` reported.

**Task 4 Q3:** According to the recovered note, what is the IP address of the GET Bandits' control server? `10.10.13.37`

**Task 4 Q4:** According to the note, what must be disabled to restore the power? `grid lockout`

# **5. Findings**

| Finding | Value | Source |
|---|---|---|
| Evidence file | `grid_dump` (no extension), 601 kB | Task 2 |
| Initial file type | `data` (signature overwritten) | Task 2 Q1 |
| True file type | JPEG, JFIF 1.01 with EXIF, 1200x924 | Task 2 Q2 |
| Restored signature | `FF D8 FF` | Task 2 Q3 |
| Operation name | `OPERATION-BLACKOUT` | Task 2 Q4 |
| Photo timestamp | `2026:12:15 03:47:22` (device local, no offset) | Task 3 Q1 |
| Photo location | `51.507400, -0.127800`, London (Charing Cross) | Task 3 Q2 |
| Vault key | `bl4ck0ut` (plaintext trailer at end of file) | Task 4 Q1 |
| Hidden payload | ZipCrypto ZIP at offset `600587` (`0x92A0B`), `orders.txt` | Task 4 Q2 |
| Bandits' C2 server | `10.10.13.37` | Task 4 Q3 |
| Power restoration | Disable the grid lockout | Task 4 Q4 |

# **Epilogue**

The Bandits counted on a broken file staying broken. Three overwritten bytes made `grid_dump` look like noise, and an encrypted archive behind the image was meant to keep their orders out of reach. Neither held. The `JFIF` marker they left standing gave the format away, three bytes typed back into `hexedit` revived the photo, and the EXIF block they left in still put them in London at 03:47. Then they left the vault key in plain text on the last line of the file. McSkidy now has `OPERATION-BLACKOUT`, the C2 server at `10.10.13.37`, and the one thing standing between Wareville and the lights: the grid lockout.
