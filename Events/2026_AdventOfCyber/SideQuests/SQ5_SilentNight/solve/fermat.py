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
