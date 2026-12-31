# **Side Quest 5: Silent Night**
Room: https://tryhackme.com/room/sq5-silent-night-h2rt6drm

**Author:** xG//05t\
**Date:** December 30, 2026\
**Event:** Advent of Cyber 2026 Side Quests (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All work took place on the isolated analysis host the room provides, `THM-SILENT` (`10.66.178.114`), reached over RDP as `Administrator` / `SilentNightP4ssw0rd`, and on a local Kali box.

> **Note:** This is a forensics room with nothing to exploit on the host. The evidence is two files in `C:\Users\Administrator\Desktop\artifacts`: `memory.mem` and `capture.pcapng`. There is one question, and its flag is split across both files.

# **The Story**

Five winters of snow have settled over Cypher Creek, and the town has learned to keep quiet. `clara.frost`, one of five friends from Wareville spending a month there, has been compromised. Her laptop ran a small depot utility, and later that night it reached out to a server nobody in town can account for.

Sheriff Hashley suspects the Bandit Yeti, who holds the town to ransom from the top of Mt. Ransommit. A memory capture of the laptop and the network traffic from that evening were saved before the trail went cold. The job is to find what the utility was hiding, find what the server held for it, and put the two together.

# **Summary**

The capture holds one TLS session to a private address, `192.168.1.141:443`, with the server name `silent-night.thm`. The server uses a 1024-bit RSA key whose two primes share their first 100 of 128 hex digits, so Fermat factorization recovers the private key on the first try. The session negotiated `TLS_RSA_WITH_AES_128_GCM_SHA256`, which has no forward secrecy, so that key decrypts the recording. Inside is a JSON manifest with an RC4-encrypted value, `sealed`, and a note that its key is the "depot token".

The memory image shows `DepotView.exe` (PID 8844) running from Clara's profile with a planted `version.dll` loaded from its own folder. The DLL proxies normal calls to the real library and answers one extra version field, `DepotToken`. The answer is a 23-byte blob XORed with the `DEPOT_SESSION` environment variable, `CC7F-4E2A-91D3`. The decoded token is the first half of the flag and also the RC4 key that opens `sealed`, which is the second half.

| Question | Flag |
|---|---|
| Q1: What is the flag? | `THM{Th3_N1ght_H@s_G0n3_S1l3nt_Th1s_TiMe_Ar0unD}` |

# **Attack Chain**

```
capture.pcapng                          memory.mem
      |                                       |
      v                                       v
192.168.1.141:443                       DepotView.exe (PID 8844)
SNI silent-night.thm                    C:\Users\clara.frost\AppData\Local\
self-signed, RSA 1024                   CypherCreek\DepotView\
      |                                       |
      v                                       v
Fermat factorization                    planted version.dll beside it
p and q too close -> server.key         (sideloaded, proxies System32 copy)
      |                                       |
      v                                       v
Decrypt TLS_RSA session                 VerQueryValueW hook on "DepotToken"
GET /manifest/latest                    blob at 0x20b0, 23 bytes
      |                                       |
      v                                       v
sealed = RC4, key = "depot token"       XOR with DEPOT_SESSION
      |                                 CC7F-4E2A-91D3
      |                                       |
      |                                       v
      |                                 token = THM{Th3_N1ght_H@s_G0n3_
      |                                       |
      +-------------------+-------------------+
                          |
                          v
              RC4(token, sealed) = S1l3nt_Th1s_TiMe_Ar0unD}
                          |
                          v
      THM{Th3_N1ght_H@s_G0n3_S1l3nt_Th1s_TiMe_Ar0unD}
```

# **1. Setup and Evidence**

A scan confirms RDP is the only way in:

```bash
rustscan -a 10.66.178.114 --ulimit 5000 -b 500 -- -Pn -n -sV -sC -oN sq5.nmap
```

```
3389/tcp open  ms-wbt-server Microsoft Terminal Services
| ssl-cert: Subject: commonName=THM-SILENT
|   Product_Version: 10.0.17763
```

`THM-SILENT` is the analysis host, not Clara's laptop, so its name and address are not evidence. All work on it goes over RDP with Remmina, and the RDP shared folder mounts as `\\tsclient\Public`.

The `tools` folder on the desktop holds Volatility 3 (2.28.2), Ghidra 12.2, CyberChef and a Wireshark shortcut. The 17 MB capture goes to Kali. The 5.6 GB memory image stays on the box, where Volatility already has the matching symbols.

| Artifact | SHA-256 |
|---|---|
| `memory.mem` | `16e1a26f259844079fe52d51e113f0c7713626a01bdc10510cce14234aa1605f` |
| `capture.pcapng` | `234326a399e0d45469bb36b098025ae8a0814fa9949366a824cdcc968046fc0b` |

> **Note:** The commands below run with their files in one working directory. The saved copies are sorted into `recon/`, `artifacts/`, `evidence/` (Volatility output, dumps, certificate, key and decrypted manifest) and `solve/` (scripts).

# **2. Finding the Server**

The capture covers 130 seconds from 19:20:55 UTC on November 25, 2026. Clara's laptop is `10.0.0.15`.

```bash
capinfos capture.pcapng
tshark -r capture.pcapng -q -z io,phs
tshark -r capture.pcapng -q -z conv,tcp
```

One IPv4 conversation in the TCP table goes to a private address. Every other destination is public:

```
10.0.0.15:49763  <->  192.168.1.141:443   16 frames   2,497 bytes   0.0082 s
```

It starts at 19:22:23 UTC (frames 14235 to 14250). The TLS handshake names the server `silent-night.thm`, and no DNS query for that name appears in the capture. The certificate comes out of the handshake with `tshark`:

```bash
tshark -r capture.pcapng -Y "ip.src == 192.168.1.141 && tls.handshake.certificate" \
  -T fields -e tls.handshake.certificate 2>/dev/null | xxd -r -p > server.der
openssl x509 -inform der -in server.der -out server.pem
openssl x509 -in server.pem -noout -text
```

```
Issuer:  O=Cypher Creek Supply Depot, CN=silent-night.thm
Subject: O=Cypher Creek Supply Depot, CN=silent-night.thm
Public-Key: (1024 bit)
Exponent: 65537 (0x10001)
```

The certificate is self-signed, and "Supply Depot" ties it to the depot utility in the brief.

# **3. Breaking the Key**

```bash
tshark -r capture.pcapng -Y "ip.src == 192.168.1.141 && tls.handshake.type == 2" -V 2>/dev/null | grep "Cipher Suite"
```

```
Cipher Suite: TLS_RSA_WITH_AES_128_GCM_SHA256 (0x009c)
```

`TLS_RSA` means the client encrypts the session secret with the server's public key. There is no `DHE` or `ECDHE` exchange, so anyone who gets the private key later can decrypt a recording made earlier.

No public factorization of a well-made 1024-bit RSA key is known, so size alone does not break it. This key is badly made, because its primes are too close together. Any odd `n = p * q` can be written as `a^2 - b^2 = (a - b)(a + b)`. When `p` and `q` are close, `a` sits right next to the square root of `n`, and a search upward from there finds it at once. This is Fermat factorization.

```bash
python3 -m venv cryptoFun
source cryptoFun/bin/activate
pip install pycryptodome
```

`fermat.py`:

```python
from math import isqrt
from Crypto.PublicKey import RSA

cert = RSA.import_key(open("server.pem").read())
n, e = cert.n, cert.e

# n = p*q = a^2 - b^2 = (a-b)(a+b), so start at a = sqrt(n) and step up
a = isqrt(n) + 1
tries = 1
while isqrt(a*a - n)**2 != a*a - n:
    a += 1
    tries += 1

b = isqrt(a*a - n)
p, q = a - b, a + b
assert p * q == n
print("tries:", tries)
print("p =", hex(p))
print("q =", hex(q))

d = pow(e, -1, (p-1)*(q-1))
open("server.key", "wb").write(RSA.construct((n, e, d, p, q)).export_key())
```

```
tries: 1
p = 0xe6d1f12f2a6ee1bf2c343f3e9b864e89a6bb700c972fd5b4cbae34d870e44956430425b4e28497154b62a80529632b9a67fc6a3c19653b37ddfa7c67efac29e9
q = 0xe6d1f12f2a6ee1bf2c343f3e9b864e89a6bb700c972fd5b4cbae34d870e44956430425b4e28497154b62a80529632b9a67fc87ac18e167844afb2f6ddf34d96f
```

The first 100 of 128 hex digits match. Comparing the modulus of the rebuilt key with the certificate proves it is the right one:

```bash
openssl rsa  -in server.key -noout -modulus | sha256sum
openssl x509 -in server.pem -noout -modulus | sha256sum
```

Both return `efde5e0a89701b7fa32a64aa7ebcf8631b4725f90585ed0bbcdf783f976e8cbe`.

# **4. Reading the Session**

In Wireshark, add `server.key` under Edit, Preferences, RSA Keys, reload, filter on `ip.addr == 192.168.1.141 && http`, and follow the HTTP stream. The same result from the terminal:

```bash
STREAM=$(tshark -r capture.pcapng -Y "ip.addr == 192.168.1.141 && tcp" -T fields -e tcp.stream 2>/dev/null | sort -u)
tshark -r capture.pcapng \
  -o "uat:rsa_keys:\"$PWD/server.key\",\"\"" \
  -q -z "follow,http,ascii,$STREAM" 2>/dev/null
```

Stream 84 decrypts to:

```
GET /manifest/latest HTTP/1.1
Host: silent-night.thm
User-Agent: curl/7.83.1
Accept: */*

HTTP/1.1 200 OK
Date: Wed, 25 Nov 2026 19:22:24 GMT
Content-Type: application/json
Content-Length: 177
Connection: close

{"depot": "Cypher Creek Supply Depot", "manifest": "2.3", "cipher": "rc4", "key": "depot token", "encoding": "hex", "sealed": "dc1d91063867819b6ed4940a6eba2dede7b7a87c35058190"}
```

`sealed` is 24 bytes of RC4 ciphertext in hex. The `key` field describes the key and does not contain it. The literal string `depot token` does not decrypt the value. The token has to come from the laptop.

# **5. Finding the Utility**

On the Windows box:

```powershell
$vol = "C:\Users\Administrator\Desktop\tools\volatility3-2.28.2\vol.py"
$mem = "C:\Users\Administrator\Desktop\artifacts\memory.mem"
$out = "C:\Users\Administrator\Desktop\out"
New-Item -ItemType Directory $out -Force | Out-Null

python $vol -f $mem windows.info
python $vol -f $mem windows.pstree  | Out-File $out\pstree.txt  -Encoding utf8
python $vol -f $mem windows.cmdline | Out-File $out\cmdline.txt -Encoding utf8
```

`windows.info` reports Windows 10 build 19041 and a `SystemTime` of 14:17:08 UTC. Three programs run from Clara's profile. `OneDrive.exe` is in its normal location, and `FTK Imager.exe` is a memory capture tool started 25 seconds before the image time. The third does not belong:

```
PID   PPID  Name           Created (UTC)  Path
8844  2720  DepotView.exe  14:15:19       C:\Users\clara.frost\AppData\Local\CypherCreek\DepotView\DepotView.exe
8852  8844  conhost.exe    14:15:19       C:\Windows\system32\conhost.exe
```

The parent is `explorer.exe`, and the `conhost.exe` child marks it as a console program.

> **Note:** The image predates the callout, so the TLS connection and the process that made it are not in memory, and `windows.netscan` cannot tie the request to a process. The recorded gap is five hours and five minutes. That is close to the UTC-5 offset, and the server's `Date` header agrees with the capture clock, so the laptop clock could have been wrong and the true gap a few minutes. The order of events is the same in both cases.

# **6. The Planted DLL**

```powershell
$dump = "$out\dump"
New-Item -ItemType Directory $dump -Force | Out-Null
python $vol -o $dump -f $mem windows.pslist  --pid 8844 --dump
python $vol -o $dump -f $mem windows.vadinfo --pid 8844 --dump | Out-File $out\vad.txt  -Encoding utf8
python $vol -o $dump -f $mem windows.dlllist --pid 8844 --dump | Out-File $out\dlls.txt -Encoding utf8
```

The process has two copies of the same library loaded:

```
0x7fff00690000  VERSION.dll  C:\Users\clara.frost\AppData\Local\CypherCreek\DepotView\VERSION.dll
0x7fff17310000  version.dll  C:\Windows\system32\version.dll
```

This is DLL sideloading. `DepotView.exe` imports three functions from `VERSION.dll`, Windows checks the program's own folder before `System32`, and the planted copy loads first. It then loads the real one so that normal calls still work, which is DLL proxying.

`strings` is not on the box's path, so a short script, `strings.py`, prints ASCII and UTF-16 strings from each dump:

```powershell
$dll = (Get-ChildItem "$dump\*version*7fff00690000*").FullName
$exe = (Get-ChildItem "$dump\8844.DepotView*").FullName
python "$out\strings.py" $exe
python "$out\strings.py" $dll
```

`DepotView.exe` prints `Depot server: silent-night.thm`, which links it to the capture. It asks for only three normal version fields: `CompanyName`, `ProductName` and `FileVersion`. It imports only from `KERNEL32.dll` and `VERSION.dll`, and the DLL imports only from `KERNEL32.dll`. Neither has a networking import, so nothing here shows that `DepotView.exe` made the request itself. The DLL's strings give it away, with a made-up version field, an environment variable and the imports to load another library:

```
0x20a0  DEPOT_SESSION
0x20b2  z=y\vm
0x2058  \StringFileInfo\040904b0\DepotToken
        GetEnvironmentVariableA  GetProcAddress  GetSystemDirectoryW  LoadLibraryW  lstrcmpiW
```

| Dump | SHA-256 |
|---|---|
| `DepotView.dmp` | `8880dcee124dce6de99aead292721ad6754e488802449ab23c5b9f05a04a3758` |
| `version_sideload.dmp` | `8e4abf2b4b5d4a7ac614d6c30de060678324a4ca7621f92e143232a4a7009859` |

These are hashes of images rebuilt from memory. They do not match the original files on disk.

# **7. Recovering the Token**

Disassembling the DLL shows the logic in its exported `VerQueryValueW`, at offset `0x1140`:

| Offset | Action |
|---|---|
| `0x1177` | Compare the requested field with `\StringFileInfo\040904b0\DepotToken` using `lstrcmpiW` |
| `0x119c` | No match: jump to the real `VerQueryValueW` in `System32` |
| `0x11ba` | Match: read `DEPOT_SESSION` with `GetEnvironmentVariableA` |
| `0x11e0` to `0x11fe` | XOR the blob at `0x20b0` with that value, repeating the key, for `0x17` (23) bytes |
| `0x120d` | Return the decoded buffer at `0x3000` to the caller |

`DepotView.exe` has no `DepotToken` string, and the output buffer at `0x3000` is empty in the dump. The DLL had not decoded the token when the image was taken, so there is no plain-text copy in that buffer to read. The token has to be rebuilt from its two inputs.

The first input is in the process environment:

```powershell
python $vol -f $mem windows.envars --pid 8844 | Out-File $out\envars.txt -Encoding utf8
Select-String -Path $out\envars.txt -Pattern 'DEPOT' | ForEach-Object Line
```

```
8844  DepotView.exe  0x17b34091cf0  DEPOT_SESSION  CC7F-4E2A-91D3
```

The second is the blob in the DLL. The dump is laid out as it was in memory, so the offset in the file is the same as the offset in the disassembly:

```
0020b0  17 0b 7a 3d 79 5c 76 6d 0f 1c 5e 59 30 6c 0b 03
0020c0  44 19 6a 04 2b 01 1e
```

XOR with the repeating key gives the token:

```
THM{Th3_N1ght_H@s_G0n3_
```

> **Note:** The blob is exactly 23 bytes and the token has no closing brace. Reading further XORs the key with empty bytes and prints the key itself (`-91D3CC7F-4...`). Passing that longer string to RC4 returns garbage.

# **8. Opening the Sealed Value**

The token is the RC4 key for `sealed`. `rc4.py` is a plain RC4 implementation with the hex value built in:

```powershell
python "$out\rc4.py" 'THM{Th3_N1ght_H@s_G0n3_'
```

```
b'S1l3nt_Th1s_TiMe_Ar0unD}'
```

The token is the first half of the flag and the decrypted value is the second.

**Q1:** What is the flag? `THM{Th3_N1ght_H@s_G0n3_S1l3nt_Th1s_TiMe_Ar0unD}`

`solve/unseal.py` repeats sections 7 and 8 in one pass from the saved evidence. It reads the session value, the DLL dump and the decrypted manifest, and never runs the DLL:

```bash
python3 solve/unseal.py
```

# **9. Command Reference**

| Phase | Command | Purpose |
|---|---|---|
| Recon | `rustscan -a 10.66.178.114 -- -Pn -n -sV -sC` | Confirm RDP is the only service |
| Network | `tshark -r capture.pcapng -q -z conv,tcp` | Find the one private destination |
| Network | `tshark ... -e tls.handshake.certificate \| xxd -r -p > server.der` | Extract the server certificate |
| Crypto | `python3 fermat.py` | Factor the modulus and write `server.key` |
| Network | `tshark -o "uat:rsa_keys:..." -q -z "follow,http,ascii,84"` | Decrypt and read the manifest |
| Memory | `vol.py -f memory.mem windows.pstree` | Find `DepotView.exe`, PID 8844 |
| Memory | `vol.py ... windows.dlllist --pid 8844 --dump` | Find and dump the planted `VERSION.dll` |
| Memory | `vol.py ... windows.envars --pid 8844` | Read `DEPOT_SESSION` |
| Solve | `python xor.py <dll dump>` | Decode the token |
| Solve | `python rc4.py '<token>'` | Decrypt `sealed` |

# **Epilogue**

Neither artifact holds the answer alone. The server kept half of the flag behind a key it never sent, and the laptop kept that key inside a library with a name nobody looks at twice. The utility on top was a prop: a small console window that printed a server name and waited for Enter while the DLL beside it held the secret. Both sides failed on their own. The server picked two primes that were almost the same number, and the DLL took its decoding key from the process environment, where the memory capture preserved it.
