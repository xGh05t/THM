# **Management Wants a Word**

Room: https://tryhackme.com/room/hh-managementwantsaword-6bf3cc41

Author: xG//05t  
Date: Sunday, August 09, 2026

> **Disclaimer:** This document is written for educational purposes and covers work performed against a TryHackMe lab environment provisioned for that purpose. Nothing here is to be applied to systems outside an authorized engagement scope.

> **Note:** All hashes, keys, and passwords are recorded unmasked. This is an after-action record, not a distributable report.

# **Summary**

Hacker Holidays 2026 Day 14, a Byte Lotus continuation and the second forensics room of the event. The artifact set is a KAPE triage collection pulled from a guest laptop abandoned in Room 214, registered to `vera`, the concierge persona running through the whole Byte Lotus track.

The room is a single unbroken credential chain. Chrome stores a saved login whose password is protected by an AES-256-GCM key, that key is DPAPI wrapped, DPAPI is keyed off the user's Windows logon password, and that password is recoverable from the `SAM` hive in the same collection. Every link is present in the triage set, so the entire chain runs offline with no live host. The recovered credential mounts a VeraCrypt container sitting in the user's Documents folder, and the flag is inside as a rendered image on a fake invoice.

The collection was deliberately trimmed. There is no Prefetch, no Amcache, no `$MFT`, and no `$UsnJrnl`. Only registry hives and browser artifacts were captured. That absence is itself the strongest pointer in the room: with no filesystem metadata to hunt through, anything that matters has to already be in the tree.

# **Attack Chain**

```
KAPE collection review               -> Documents/backup is the only anomaly
Chrome Web Data (autofill)           -> username VeraSecretVault
Chrome Login Data                    -> 56-byte v10 blob, no App-Bound Encryption
SAM + SYSTEM hives                   -> vera NT hash 1241186a4aac4f34f4bf7ace71b396a8
hashcat -m 1000 + rockyou            -> minivera
DPAPI master key c90719ef            -> unwrapped with minivera (User Key SHA1)
Local State os_crypt.encrypted_key   -> AES key 206a39a0971327ea9487e4aea9844f5d36...
Login Data password_value            -> Wh4t1sV3raD0inG0nTh1sH0st
Documents/backup (100 MiB, ent 7.99) -> VeraCrypt container
cryptsetup --type tcrypt --veracrypt -> mounted read-only
important_invoice_byte_lotus.pdf     -> THM{1t_w4s_V3r4_A11_Al0ng?!}
```

# **1. Collection Review**

The download extracts to a standard KAPE `C` tree. Enumerating it first is worth the thirty seconds because it defines the scope of everything that follows.

```bash
tree management-wants-a-word-forensics-hh-day-14
```

What is present:

| Path | Content |
|---|---|
| `C/Windows/System32/config` | `SAM`, `SYSTEM`, `SOFTWARE`, `SECURITY`, `DEFAULT` |
| `C/Users/vera/NTUSER.DAT` | User hive |
| `C/Users/vera/AppData/Local/Microsoft/Windows/UsrClass.dat` | Shell hive |
| `C/Users/vera/AppData/Roaming/Microsoft/Protect/S-1-5-21-2529683458-431225740-1723070931-1000/` | DPAPI master key `c90719ef-5b98-474e-b934-136d606a702a` and `Preferred` |
| `C/Users/vera/AppData/Local/Google/Chrome For Testing/User Data/` | Full browser profile, version 145.0.7584.0 |
| `C/Users/vera/Documents/backup` | Unexplained 100 MiB file |

What is absent: Prefetch, Amcache, Shimcache, `$MFT`, `$UsnJrnl`, event logs. No Firefox profile either, so the Mozilla `logins.json` and `key4.db` path does not apply.

Two observations set the direction. The DPAPI master key and the `SAM` hive were both collected, which is exactly the pair required to decrypt Chrome credentials offline. And `Documents/backup` is the only file in the tree that does not belong to a standard KAPE target.

The browser being Chrome For Testing rather than stock Chrome matters. Chrome For Testing ships without the elevation service, so App-Bound Encryption is not available to it. Credential blobs stay on the legacy `v10` and `v11` DPAPI scheme rather than the `v20` ABE scheme, which keeps the whole chain workable offline.

# **2. Browser Artifact Triage**

Set a path variable, the Chrome tree is deep enough that repeated typing invites mistakes.

```bash
P="management-wants-a-word-forensics-hh-day-14/KAPE/C/Users/vera/AppData/Local/Google/Chrome For Testing/User Data/Default"
```

Autofill lives in `Web Data` and is plaintext SQLite, no decryption required.

```bash
sqlite3 "$P/Web Data" "select name, value, count, datetime(date_created,'unixepoch') from autofill;"
```

```
username|VeraSecretVault|1|2026-07-19 22:53:30
```

Saved logins live in `Login Data`. The URL and username columns are plaintext, only `password_value` is encrypted.

```bash
sqlite3 "$P/Login Data" "select origin_url, username_value, length(password_value) from logins;"
```

```
http://bytelotus.thm:8080/|VeraSecretVault|56
```

The blob length is informative on its own. A `v10` Chrome blob is a 3-byte version prefix, a 12-byte GCM nonce, the ciphertext, and a 16-byte authentication tag. 56 minus 3 minus 12 minus 16 leaves 25 bytes of ciphertext, and GCM is a stream mode with no padding, so the plaintext password is exactly 25 characters.

`History` was checked for downloads and returned nothing, so the container's origin is not recorded.

# **3. Container Identification**

`Documents/backup` needs to be characterized before spending effort on the credential chain.

```bash
ls -la management-wants-a-word-forensics-hh-day-14/KAPE/C/Users/vera/Documents/
file management-wants-a-word-forensics-hh-day-14/KAPE/C/Users/vera/Documents/backup
ent management-wants-a-word-forensics-hh-day-14/KAPE/C/Users/vera/Documents/backup
hexdump -C management-wants-a-word-forensics-hh-day-14/KAPE/C/Users/vera/Documents/backup | head -5
```

```
-rw-rw-rw- 1 kali kali 104857600 Aug  4 14:15 backup

backup: data

Entropy = 7.999998 bits per byte.
Chi square distribution for 104857600 samples is 254.32, and randomly
would exceed this value 50.02 percent of the times.
Arithmetic mean value of data bytes is 127.5028 (127.5 = random).
Serial correlation coefficient is 0.000052 (totally uncorrelated = 0.0).

00000000  f3 72 f7 cc d6 07 4b 17  a8 aa 88 65 12 af ab df  |.r....K....e....|
00000010  f2 93 9a 74 72 ea ac bc  be e5 b4 79 4c 88 5c 7f  |...tr......yL.\.|
```

That is a VeraCrypt volume. The identification rests on four properties, since VeraCrypt containers carry no magic bytes by design:

1. `file` returns `data`, meaning no recognized signature anywhere in the header.
2. Size is 104857600 bytes, exactly 100 MiB, and a clean multiple of 512.
3. Entropy is 7.999998 of a possible 8.
4. Chi-square lands at 50.02 percent, which is the center of the distribution for genuine random data. Compressed or encoded data that merely looks high entropy fails this test.

The room's social media hint referenced version `1.26.29`. That release added Argon2id as an alternative KDF and fixed CVE-2026-54073, a regression from 1.26.6 where hidden volume quick format wrote plaintext zero sectors at 128 MiB intervals and broke plausible deniability. Neither applies here. At 100 MiB the container is too small to contain a 128 MiB interval, so the zero-sector tell cannot manifest even in principle. The version number is a pointer at the product, nothing more.

# **4. Local Account Hash Recovery**

The `SAM` and `SYSTEM` hives yield the local account hashes. `SYSTEM` supplies the boot key that decrypts the `SAM` password hashes.

```bash
C="management-wants-a-word-forensics-hh-day-14/KAPE/C/Windows/System32/config"
impacket-secretsdump -sam "$C/SAM" -system "$C/SYSTEM" LOCAL
```

```
[*] Target system bootKey: 0x0f6f73ce89c8cda52d06fcc5131e040f
[*] Dumping local SAM hashes (uid:rid:lmhash:nthash)
Administrator:500:aad3b435b51404eeaad3b435b51404ee:1241186a4aac4f34f4bf7ace71b396a8:::
Guest:501:aad3b435b51404eeaad3b435b51404ee:31d6cfe0d16ae931b73c59d7e0c089c0:::
DefaultAccount:503:aad3b435b51404eeaad3b435b51404ee:31d6cfe0d16ae931b73c59d7e0c089c0:::
WDAGUtilityAccount:504:aad3b435b51404eeaad3b435b51404ee:1961c38510b8e33fcdb1879616d12dfc:::
vera:1000:aad3b435b51404eeaad3b435b51404ee:1241186a4aac4f34f4bf7ace71b396a8:::
```

`vera` at RID 1000 and `Administrator` at RID 500 carry the same NT hash, so the same password was set on both accounts. `Guest` and `DefaultAccount` show `31d6cfe0d16ae931b73c59d7e0c089c0`, the NT hash of an empty string, and are disabled.

Pull the wordlist if it is not already unpacked.

```bash
wget https://github.com/brannondorsey/naive-hashcat/releases/download/data/rockyou.txt -O /usr/share/wordlists/rockyou.txt
```

Crack the hash. Write it bare, one hash per line, with no username field.

```bash
echo '1241186a4aac4f34f4bf7ace71b396a8' > vera.hash
hashcat -m 1000 -a 0 vera.hash /usr/share/wordlists/rockyou.txt -O
```

```
1241186a4aac4f34f4bf7ace71b396a8:minivera
```

Twelve seconds on CPU, hit at 38 percent through the list.

> **Note:** `--username` was tried on the first pass and hashcat rejected the input with `Failed to parse hashes using the 'native hashcat' format`. That flag tells hashcat to expect `user:hash` and strip the leading field. The file here is a bare hash, so the flag must be omitted.

# **5. DPAPI Master Key Decryption**

Chrome's encryption key is protected by DPAPI, and the user's DPAPI master key is protected by their logon password. For a local account the derivation runs off SHA1 of the UTF-16LE password, so the NT hash alone is not sufficient and the plaintext from the previous step is required.

```bash
U="management-wants-a-word-forensics-hh-day-14/KAPE/C/Users/vera"
SID="S-1-5-21-2529683458-431225740-1723070931-1000"

impacket-dpapi masterkey \
  -file "$U/AppData/Roaming/Microsoft/Protect/$SID/c90719ef-5b98-474e-b934-136d606a702a" \
  -sid "$SID" -password 'minivera'
```

```
[MASTERKEYFILE]
Version     :        2 (2)
Guid        : c90719ef-5b98-474e-b934-136d606a702a
Flags       :        5 (5)
MasterKeyLen: 000000b0 (176)
BackupKeyLen: 00000090 (144)
CredHistLen : 00000014 (20)
DomainKeyLen: 00000000 (0)

Decrypted key with User Key (SHA1)
Decrypted key: 0x5e5715ec9b6df5a86e97902692a66d28e691f05d5bc1e04d0159cfe960e94c978c07e5004a0179d3a96df2468885a28175b0b02cc064445f116a752d2b3e9d40
```

`DomainKeyLen` of zero confirms a standalone workstation with no domain backup key, so the local password is the only route in.

# **6. Chrome Key Extraction**

Chrome stores its AES key in `Local State` as base64 under `os_crypt.encrypted_key`. The decoded value carries a 5-byte `DPAPI` ASCII prefix ahead of the actual DPAPI blob, and that prefix has to be stripped before impacket will parse it.

```bash
CFT="$U/AppData/Local/Google/Chrome For Testing/User Data"

python3 -c "
import json,base64
d=json.load(open('$CFT/Local State'))
open('key.blob','wb').write(base64.b64decode(d['os_crypt']['encrypted_key'])[5:])
"

impacket-dpapi unprotect -file key.blob -key 0x5e5715ec9b6df5a86e97902692a66d28e691f05d5bc1e04d0159cfe960e94c978c07e5004a0179d3a96df2468885a28175b0b02cc064445f116a752d2b3e9d40
```

```
Successfully decrypted data
 0000   20 6A 39 A0 97 13 27 EA  94 87 E4 AE A9 84 4F 5D    j9...'.......O]
 0010   36 70 16 24 56 98 22 76  93 9A 71 26 46 DA 0B 02   6p.$V."v..q&F...
```

Flattened, the AES-256 key is `206a39a0971327ea9487e4aea9844f5d3670162456982276939a712646da0b02`.

# **7. Credential Decryption**

With the key in hand the `Login Data` blob decrypts directly. Kali does not ship `pycryptodome`, so the stock `python3-cryptography` AEAD interface was used instead.

```bash
python3 -c "
import sqlite3
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
key = bytes.fromhex('206a39a0971327ea9487e4aea9844f5d3670162456982276939a712646da0b02')
b = sqlite3.connect('$CFT/Default/Login Data').execute('select password_value from logins').fetchone()[0]
print(AESGCM(key).decrypt(b[3:15], b[15:], None).decode())
"
```

```
Wh4t1sV3raD0inG0nTh1sH0st
```

Twenty five characters, matching the blob arithmetic from section 2 exactly.

> **Note:** The two crypto libraries take the tag differently. `cryptography.AESGCM.decrypt()` expects the tag appended to the ciphertext, so the slice is `b[15:]`. PyCryptodome's `decrypt_and_verify()` takes them as separate arguments, so the equivalent call is `AES.new(key, AES.MODE_GCM, b[3:15]).decrypt_and_verify(b[15:-16], b[-16:])`. If neither library is installed, impacket pulls in `pycryptodomex`, which is importable as `Cryptodome.Cipher`.

# **8. Mounting the Container**

There is no `veracrypt` package in the Kali repositories. It is not needed, since `cryptsetup` handles VeraCrypt volumes natively through its TrueCrypt backend and is installed by default.

```bash
echo 'Wh4t1sV3raD0inG0nTh1sH0st' | sudo cryptsetup --type tcrypt --veracrypt \
  open "$U/Documents/backup" veravol

mkdir vera-mount
sudo mount -o ro /dev/mapper/veravol vera-mount
ls -lahR vera-mount
```

```
vera-mount:
drwxr-xr-x 2 root root 1.0K Aug  4 06:16 '$RECYCLE.BIN'
drwxr-xr-x 2 root root 1.0K Aug  4 06:16  secret_financial_documents
drwxr-xr-x 2 root root 1.0K Aug  4 06:17 'System Volume Information'

vera-mount/secret_financial_documents:
-rwxr-xr-x 1 root root  27K Aug  3 18:22 important_invoice_byte_lotus.pdf
-rwxr-xr-x 1 root root  427 Jul 19 17:04 transactions_q3.csv
```

Mounted read only to avoid writing to the evidence. Copies were taken out to a working directory before analysis.

```bash
mkdir loot
cp vera-mount/secret_financial_documents/* loot/
```

# **9. Flag Recovery**

`important_invoice_byte_lotus.pdf` is a mocked up Byte Lotus invoice, number 2122/9090/5050, billed to "Hotel Cleaning LLC" for $100. The flag is a line item on it.

Text extraction returns nothing useful because the invoice body is a rendered raster image rather than a text layer. The poppler tools are packaged as `poppler-utils`, not under the individual binary names.

```bash
sudo apt install poppler-utils tesseract-ocr
pdfimages -all loot/important_invoice_byte_lotus.pdf invoice
tesseract invoice-000.png -
```

```
1. |Flag: THM(1t_w4s_var4_A11 Along?!)
```

OCR is not reliable on leetspeak inside a decorative invoice template. Every category of error shows up in that one line: braces read as parentheses, `V3r4` read as `var4`, the underscore read as a space, and the case folded. The string was read off the rendered image by eye instead.

```bash
display loot/important_invoice_byte_lotus.pdf
```

**Flag: `THM{1t_w4s_V3r4_A11_Al0ng?!}`**

Teardown:

```bash
sudo umount vera-mount && sudo cryptsetup close veravol
```

# **10. Misdirection Notes**

Four things in this room point somewhere the solution does not go, and each cost time.

The title implies a Word document. There is no `.docx` anywhere in the collection or in the container. "Management wants a word" is the room's narrative payoff about Vera, not a file format hint.

The `1.26.29` version number reads at first like a pointer at CVE-2026-54073 and hidden volume detection. The container is 100 MiB and the zero-sector artifact appears at 128 MiB intervals, so the tell cannot exist in a volume this size. The version is only there to identify the product.

The `$RECYCLE.BIN` directory and the fill ratio, roughly 30K of live data in a 100 MiB volume, both suggest deleted file recovery. `fls`, `tsk_recover`, and carving were all staged and none were needed. The empty space is just the container's default allocation.

`transactions_q3.csv` sits next to the flag file in a directory named `secret_financial_documents` and contains nothing of use. It is set dressing.

The one hint that was accurate throughout is `@0xMia`'s line about the browser remembering things. The entire room is that chain and nothing else.
