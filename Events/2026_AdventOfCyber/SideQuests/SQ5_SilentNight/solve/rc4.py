import sys
def rc4(k, data):
    S = list(range(256)); j = 0
    for i in range(256):
        j = (j + S[i] + k[i % len(k)]) % 256
        S[i], S[j] = S[j], S[i]
    i = j = 0; out = bytearray()
    for b in data:
        i = (i + 1) % 256; j = (j + S[i]) % 256
        S[i], S[j] = S[j], S[i]
        out.append(b ^ S[(S[i] + S[j]) % 256])
    return bytes(out)
sealed = bytes.fromhex("dc1d91063867819b6ed4940a6eba2dede7b7a87c35058190")
print(rc4(sys.argv[1].encode(), sealed))
