import sys
d = open(sys.argv[1], "rb").read()
key = b"CC7F-4E2A-91D3"
print("raw 0x2090-0x2100:")
for o in range(0x2090, 0x2100, 16):
    print(f"{o:06x}  {d[o:o+16].hex(' ')}")
blob = d[0x20b0:0x20f0]
out = bytes(b ^ key[i % len(key)] for i, b in enumerate(blob))
print("decoded:", out)
if b"}" in out:
    print("token  :", out[:out.index(b"}")+1].decode("latin-1"))
