# **Room 404**

Room: https://tryhackme.com/room/hh-room404-804573bf

Author: `xG//05t`
Date: July 28, 2026

> **Disclaimer:** This document is written for educational purposes and covers activity performed against a TryHackMe lab machine provisioned for the Hacker Holidays 2026 event. All testing was authorized and confined to the target host.

> **Note:** This is Day 2 of the Byte Lotus track and follows directly from Day 1, "The Concierge Knows Too Much." The narrative thread is the same fictional hotel and the same night-shift developer.

# **Summary**

The Byte Lotus guest experience platform is a bare Flask application served by the Werkzeug development server on port 8080. The application registers a single route, so conventional path based content discovery returns nothing.

The exposure was a `.git` directory served by the application itself. The developer set Flask's `static_folder` to the application root, which caused the repository metadata to be served over HTTP alongside the site. A `rustscan` sweep piped into an nmap service scan with default scripts identified this through the `http-git` NSE script. `git-dumper` reconstructed the repository from the loose objects, and the flag was present in `README.md` in the single commit, labeled as a staging value to be removed before launch.

Flag: `THM{byt3_l0tus_n3v3r_f0rg3ts}`

# **Attack Chain**

```
rustscan + nmap -sCV -sC   ->  22/tcp OpenSSH 9.6p1, 8080/tcp Werkzeug 3.0.1
NSE http-git               ->  .git repository found at /.git/
git-dumper                 ->  full repository reconstructed from 5 loose objects
README.md                  ->  THM{byt3_l0tus_n3v3r_f0rg3ts}
```

# **1. Full Port Scan**

The room brief supplied a port and a protocol. That is tasking, not scope. The engagement opens with a full sweep of the host and a service scan with default scripts against everything that answers.

```bash
rustscan -a 10.67.147.247 --ulimit 5000 -- -n -Pn -sV -sC -oN Room404.nmap
```

```
PORT     STATE SERVICE VERSION
22/tcp   open  ssh     OpenSSH 9.6p1 Ubuntu 3ubuntu13.16 (Ubuntu Linux; protocol 2.0)
8080/tcp open  http    Werkzeug httpd 3.0.1 (Python 3.12.3)
|_http-server-header: Werkzeug/3.0.1 Python/3.12.3
| http-methods:
|_  Supported Methods: GET HEAD OPTIONS
|_http-title: Byte Lotus - Stay Noticed
| http-git:
|   10.67.147.247:8080/.git/
|     Git repository found!
|     Repository description: Unnamed repository; edit this file 'description' to name the...
|_    Last commit message: initial Byte Lotus guest platform
```

The scan completed in eight seconds and answered both objectives in one pass.

Werkzeug 3.0.1 answering directly with no reverse proxy means this is a Flask application on the development server. Flask serves only what a developer registered with a route decorator, and `http-methods` confirms the root accepts GET, HEAD, and OPTIONS only.

The `-sC` default script set includes `http-git`, which requests `/.git/HEAD` and parses the result. The repository is exposed because the developer pointed Flask's `static_folder` at the application root, which causes the auto registered static route to serve everything in that directory including the repository metadata. Flask does not serve dotfiles under a default configuration. This deployment is not using the default configuration, which is exactly the kind of assumption a service scan settles for free.

# **2. Landing Page Review**

The root page was pulled and read before touching the repository.

```bash
curl -s http://10.67.147.247:8080/ > index.html
cat index.html
```

The page is a static marketing splash with one link and no scripts.

```html
<div class="cta"><a href="/booking">Reserve a stay</a></div>
```

```html
<span>guest experience platform &middot; build staging</span>
```

`/booking` returns a 404, so the link in the template is dead.

```bash
curl -si http://10.67.147.247:8080/booking
```

```
HTTP/1.1 404 NOT FOUND
Server: Werkzeug/3.0.1 Python/3.12.3
Content-Type: text/plain; charset=utf-8
Content-Length: 13

404 Not Found
```

Flask's stock 404 is an HTML document of roughly 200 bytes. This response is 13 bytes of `text/plain`, which means a custom error handler is registered and the application has one working route. The footer string `build staging` confirms a non production deployment.

# **3. Repository Dump**

```bash
pipx install git-dumper
git-dumper http://10.67.147.247:8080/.git/ ./room404-src
```

```
[-] Testing http://10.67.147.247:8080/.git/HEAD [200]
[-] Fetching .git recursively
[-] Fetching http://10.67.147.247:8080/.git/objects/0a/12caa4e52a965e89e5eccf5760924b21aacbf7 [200]
[-] Fetching http://10.67.147.247:8080/.git/objects/fa/45dbd69394ea9e13683d9efb6a0220daac59d4 [200]
[-] Fetching http://10.67.147.247:8080/.git/objects/25/75ab073f67615a27135663ed36794c2d2584fb [200]
[-] Fetching http://10.67.147.247:8080/.git/objects/a5/965c580fee91d852e5b19a8290da02d2926523 [200]
[-] Fetching http://10.67.147.247:8080/.git/objects/0f/13550b4cb13e9f30c61d5b342c532d21e45bda [200]
[-] Sanitizing .git/config
[-] Running git checkout .
Updated 3 paths from the index
```

Directory listing was enabled on `/.git/`, so the dumper walked the tree directly rather than falling back to object name inference. Five loose objects, no packfile.

```bash
cd room404-src
ls -lah
git log --oneline --all --stat
```

```
-rw-rw-r-- 1 kali kali  263 Jul 28 13:15 app.js
-rw-rw-r-- 1 kali kali 2.5K Jul 28 13:15 index.html
-rw-rw-r-- 1 kali kali  238 Jul 28 13:15 README.md
```

```
0f13550 (HEAD -> main) initial Byte Lotus guest platform
 README.md  |  6 ++++++
 app.js     |  8 ++++++++
 index.html | 52 ++++++++++++++++++++++++++++++++++++++++++++++++++++
 3 files changed, 66 insertions(+)
```

One commit on `main`. Five objects accounts for one commit, one tree, and three blobs, which confirms nothing was deleted in history and no dangling objects needed recovery. On a repository with a deeper history the next step would be a sweep of every object including unreferenced ones.

```bash
git rev-list --objects --all | cut -d' ' -f1 | \
  while read o; do git cat-file -p "$o" 2>/dev/null; done | grep -oE 'THM\{[^}]+\}'
git fsck --lost-found --unreachable
```

# **4. Flag Recovery**

```bash
cat README.md
```

```
# Byte Lotus - Guest Experience Platform

Internal staging repository for the guest app and concierge personalization
service. Do not deploy this folder to production.

Staging flag (remove before launch): THM{byt3_l0tus_n3v3r_f0rg3ts}
```

Flag: `THM{byt3_l0tus_n3v3r_f0rg3ts}`

# **5. Residual Findings**

`app.js` is a front end stub that names an endpoint appearing nowhere in the served HTML and nowhere in any wordlist.

```javascript
// Byte Lotus guest app - front-end stub
// concierge personalization is served from the profiling service.
const API = "/api/guest";
async function greet() {
  // TODO: wire to live endpoint before launch
  console.log("welcome back. your usual?");
}
greet();
```

`/api/guest` is the unlisted route referenced in the room brief. The `README.md` also describes two components, the guest app and a concierge personalization service, while only one was found on this host. Rooms 214 and 112 from the Day 1 VERA session are the guest identifiers worth carrying into any follow on against that endpoint.

# **6. Operator Notes**

Scan order decided this room. The `http-git` script ships in the nmap default set and needs no configuration, no wordlist, and no prior knowledge of the application. It reads `/.git/HEAD`, and if the repository is exposed it says so. Running the full sweep with `-sC` before any manual work turns this room into a four step chain.

The general rule the room enforces: a brief that names a port is describing where to look, not the limit of what is reachable. Sweep the host, service scan everything that answers, then start reading.

The secondary note is response validation on this specific target. The root returns `200` with an identical 2554 byte body for any query string supplied, so status codes alone carry no signal when probing it. Body content or response size is the only reliable discriminator here. That matters for anyone probing `/api/guest` on a follow on.
