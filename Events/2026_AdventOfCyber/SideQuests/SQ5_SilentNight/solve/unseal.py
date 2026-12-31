#!/usr/bin/env python3
"""SQ5 Silent Night: rebuild the flag from the collected evidence.

Usage: python3 solve/unseal.py    (standard library only, never runs the DLL)
"""
import re
from pathlib import Path

EV = Path(__file__).resolve().parent.parent / "evidence"
BLOB_OFF, BLOB_LEN = 0x20B0, 0x17      # from VerQueryValueW in the planted DLL


def rc4(key, data):
    s, j = list(range(256)), 0
    for i in range(256):
        j = (j + s[i] + key[i % len(key)]) % 256
        s[i], s[j] = s[j], s[i]
    i = j = 0
    out = bytearray()
    for b in data:
        i = (i + 1) % 256
        j = (j + s[i]) % 256
        s[i], s[j] = s[j], s[i]
        out.append(b ^ s[(s[i] + s[j]) % 256])
    return bytes(out)


env = (EV / "envars.txt").read_text(encoding="utf-8-sig")
session = re.search(r"DEPOT_SESSION\s+(\S+)", env).group(1).encode()

dll = (EV / "version_sideload.dmp").read_bytes()
blob = dll[BLOB_OFF:BLOB_OFF + BLOB_LEN]
token = bytes(b ^ session[i % len(session)] for i, b in enumerate(blob))

manifest = (EV / "decrypted_manifest.txt").read_text()
sealed = bytes.fromhex(re.search(r'"sealed": "([0-9a-f]+)"', manifest).group(1))
half = rc4(token, sealed)

print("session:", session.decode())
print("token  :", token.decode())
print("sealed :", half.decode())
print("flag   :", (token + half).decode())
