# **Day 07: Home (Page) Alone**
Room: https://tryhackme.com/room/webbasics-aoc2026-hap1rzb4an

**Author:** xG//05t\
**Date:** December 7, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment, using the room's in-browser `View Site` panel against the saved copy of the simulated phishing site.

> **Note:** The room has no target machine to attack. The live phishing page at `https://tbfc-holiday-2026.thm/confirm` was taken down by the attackers, and McSkidy works from the copy she saved in the TBFC office. Everything is answered from the `View Site` panel, which has three tabs: the page as email recipients saw it (the `TBFC Holiday Gift Portal` form), `The Code (What the developer sees)` for the page source, and `The Request` for the HTTP exchange. Task 1 is a "No answer needed" confirmation. There is no Task 4; the room closes with a narrative wrap up.

# **The Story**

Home alone in an empty Wareville, McSkidy is not ready to panic. On Day 06 she used an LLM to take apart the email that sent the whole town on holiday, and `AIDE` flagged one indicator above the rest: the lure link `https://tbfc-holiday-2026.thm/confirm`. The email did two jobs at once. It emptied the town and left McSkidy undefended, and it pushed every resident toward that link. The attackers have already pulled the site offline, but McSkidy saved a copy before they did. Today she takes it apart to learn how a website really works and who built this one.

The trail leads to the GET Bandits, a duo named for their specialty in web applications and web attacks: green Echo and red Techno. McSkidy has heard of them before and has even chatted with Echo. What they want this time is still open.

The room's learning objectives:

1. Learn the building blocks of a web page: HTML, CSS, and JS.
2. Explore how the World Wide Web works behind the scenes.
3. Investigate the URL and get closer to uncovering the AoC mystery.

# **Summary**

Day 07 is a web fundamentals room built around the phishing site from the Day 06 email. Task 2 breaks a web page into its three layers: HTML defines the structure with tags such as `<p>`, CSS defines the look (the saved phishing page sets its background to `#fdf6e3`), and JavaScript adds animation and interactivity. The page itself is the `TBFC Holiday Gift Portal`, a form that asks employees for their roles, the tools they use, the security software installed on their machines, and a system password, then sends it all to the attackers with a `POST` request. Task 3 follows the page from the network side. DNS resolves `tbfc-holiday-2026.thm` to `10.10.87.42`, the browser sends an HTTP `GET` request that identifies itself with the User-Agent `Mozilla/5.0`, and the web server answers with status code `200`. The investigation puts the GET Bandits, Echo and Techno, behind the email, the site, and the operation as a whole. Their goal is confidential information about Wareville and TBFC.

| Task | Question | Answer |
|---|---|---|
| 2: How a Web Page Is Made | What language defines the structure of web pages and uses tags like `<p>`? | `HTML` |
| 2: How a Web Page Is Made | In the demo site (View Site → The Code (What the developer sees)), what is the hex value of the page's background? | `#fdf6e3` |
| 2: How a Web Page Is Made | What language can be used for web page animation and interactivity? | `JavaScript` |
| 3: GET Bandits and Their Site | What is the IP address of the malicious `tbfc-holiday-2026.thm` domain? | `10.10.87.42` |
| 3: GET Bandits and Their Site | What User-Agent header did the browser provide? | `Mozilla/5.0` |
| 3: GET Bandits and Their Site | And what status code did the web server return? | `200` |

# **Attack Chain**

```
Pull the lure from the Day 06 email          https://tbfc-holiday-2026.thm/confirm
          |
          v
Open McSkidy's saved copy                    View Site panel (live site taken down)
          |
          v
See what victims saw                         TBFC Holiday Gift Portal: roles, tools, security software, password
          |
          v
Read the page source                         HTML structure, CSS background #fdf6e3, JavaScript behaviour
          |
          v
Resolve the domain                           DNS: tbfc-holiday-2026.thm -> 10.10.87.42
          |
          v
Inspect the HTTP exchange                    The Request: GET, User-Agent Mozilla/5.0 -> 200 response
          |
          v
Trace the exfiltration                       form submit = POST to the attackers' server
          |
          v
Attribute the operation                      GET Bandits (Echo and Techno)
```

# **1. Anatomy of a Web Page**

Every page a browser shows is built from three languages, each with one job. The phishing site is no different from any legitimate site in this respect, which is exactly why it fooled people. It used the same building blocks to look like something trustworthy.

| Layer | Language | Job | House analogy |
|---|---|---|---|
| Structure | HTML | What is on the page: headings, paragraphs, links, images, forms | The frame and walls |
| Presentation | CSS | How it looks: colours, fonts, spacing, layout | The paint and decoration |
| Behaviour | JavaScript | What it does: animation, reacting to clicks, checking and sending input | The wiring and appliances |

## **1.1 HTML**

HyperText Markup Language describes the structure of a page with tags. Most tags come in pairs, an opening tag and a closing tag, with the content in between:

```html
<!DOCTYPE html>
<html>
  <head>
    <title>TBFC Holiday Gift Portal</title>
  </head>
  <body>
    <h1>TBFC Holiday Gift Portal</h1>
    <p>Confirm your details to collect your gift.</p>
    <form action="/confirm" method="POST">
      <input type="text" name="role">
      <button type="submit">Confirm</button>
    </form>
  </body>
</html>
```

| Tag | Purpose |
|---|---|
| `<html>` | Root of the document |
| `<head>` | Metadata the visitor does not see directly, such as the `<title>` and linked styles and scripts |
| `<body>` | Everything rendered on screen |
| `<h1>` to `<h6>` | Headings, largest to smallest |
| `<p>` | Paragraph |
| `<a href="...">` | Link to another location |
| `<form>`, `<input>`, `<button>` | Fields that collect data and send it to a server |

The example above is a simplified illustration, not the room's source. The real markup of the saved phishing page is read in the `The Code (What the developer sees)` tab of the `View Site` panel.

**Task 2 Q1:** What language defines the structure of web pages and uses tags like `<p>`? `HTML`

## **1.2 CSS**

Cascading Style Sheets control presentation. A CSS rule is a selector that picks elements, followed by a block of property and value pairs:

```css
body {
  background-color: #fdf6e3;
  font-family: sans-serif;
}
```

Colours are commonly written as hex codes: a `#` followed by three two-digit hexadecimal pairs for red, green and blue. `#fdf6e3` breaks down to red `fd` (253), green `f6` (246), blue `e3` (227), a warm off-white. CSS can live in a `<style>` block, in a separate `.css` file linked from the `<head>`, or inline in a `style` attribute on a single tag.

Open `View Site`, switch to `The Code (What the developer sees)`, and find the rule that styles the page body. The `background` property holds the answer.

**Task 2 Q2:** In the demo site (View Site → The Code (What the developer sees)), what is the hex value of the page's background? `#fdf6e3`

## **1.3 JavaScript**

JavaScript runs in the visitor's browser and makes a page interactive: animations, menus that open, countdowns, form fields that are checked before submission, and data that is sent to a server without the visitor clicking anything else.

```javascript
document.querySelector("button").addEventListener("click", () => {
  alert("Holiday confirmed!");
});
```

Put together, the three layers are the whole phishing page. HTML builds the gift form, CSS makes it look like an official TBFC portal, and JavaScript makes it feel like a working application. Once a victim confirms, everything entered goes to the site's owners: roles, the tools employees use, installed security software, and a system password. That is a reconnaissance haul. It tells the attackers who does what at TBFC, which products to target, and which defences to evade.

**Task 2 Q3:** What language can be used for web page animation and interactivity? `JavaScript`

# **2. How the Web Works**

Typing `https://tbfc-holiday-2026.thm/confirm` into a browser kicks off the same sequence every time. The room summarises it in six steps:

1. Open the URL.
2. Resolve the domain to an IP address.
3. Connect to that IP address.
4. Take the path (`/confirm`) from the URL.
5. Request the path over HTTP.
6. Receive the content (HTML, CSS and JavaScript) and render it.

## **2.1 Reading the URL**

```
https://tbfc-holiday-2026.thm/confirm
\___/   \____________________/\_____/
  |               |               |
scheme          domain           path
```

| Part | Value | Meaning |
|---|---|---|
| Scheme | `https` | Protocol the browser uses to talk to the server (HTTP over TLS) |
| Domain | `tbfc-holiday-2026.thm` | Human-readable name of the server |
| Path | `/confirm` | Which resource on that server to fetch |

## **2.2 DNS**

Computers connect to IP addresses, not names. The Domain Name System is the internet's phone book: it turns a domain name into the IP address of the server that hosts it.

```
Browser:  "Where is tbfc-holiday-2026.thm?"
             |
             v
Resolver: checks its cache, then asks a DNS server that knows the answer
             |
             v
Answer:   tbfc-holiday-2026.thm  A  10.10.87.42
             |
             v
Browser:  opens a connection to 10.10.87.42
```

This happens every time any website is opened. On the public internet the resolver walks the DNS hierarchy (root, then top level domain, then the domain's authoritative server). `.thm` is not a public top level domain, so it only resolves inside the TryHackMe network. The record that maps a name to an IPv4 address is an `A` record. From the AttackBox or a VPN connected host, the same lookup is done with `nslookup` or `dig`:

```bash
nslookup tbfc-holiday-2026.thm
dig +short tbfc-holiday-2026.thm A
```

For an investigator the IP address is a pivot point. It identifies the server behind the domain and can tie this phishing site to other domains the GET Bandits host on the same infrastructure.

**Task 3 Q1:** What is the IP address of the malicious `tbfc-holiday-2026.thm` domain? `10.10.87.42`

## **2.3 HTTP and HTTPS**

Once connected, the browser and the server talk HTTP (HyperText Transfer Protocol). Every exchange is a request from the client followed by a response from the server. HTTPS is the same protocol wrapped in TLS encryption, so nobody on the network path can read or change the traffic.

HTTPS protects the connection, not the intent of the site. A padlock in the address bar means the browser is talking privately to `tbfc-holiday-2026.thm`. It says nothing about whether `tbfc-holiday-2026.thm` is honest. Phishing sites use HTTPS as readily as anyone else.

## **2.4 The Request**

An HTTP request has a request line (method, path, protocol version), a set of headers, and an optional body:

```http
GET /confirm HTTP/1.1
Host: tbfc-holiday-2026.thm
User-Agent: Mozilla/5.0
Accept: text/html
```

| Element | Purpose |
|---|---|
| Method | What the client wants to do with the resource |
| Path | Which resource on the server |
| `Host` header | Which site on the server, since one IP address can host many domains |
| `User-Agent` header | Self-reported identity of the client: browser and operating system |

The three methods the room covers (many more exist):

| Method | Use | Where the data travels |
|---|---|---|
| `GET` | Retrieve a resource, such as opening a page | In the URL as query parameters, if any |
| `POST` | Send data to the server, such as logging in, submitting a form, or adding a comment | In the request body |
| `DELETE` | Remove a resource, such as deleting a comment or a user | Target identified by the path |

Loading the lure page is a `GET`. Submitting the gift form is a `POST`, and that is the moment a victim's information leaves for the attackers.

The `User-Agent` is supplied by the client and the server takes it on trust. Browsers report a long string that starts with `Mozilla/5.0` for historical compatibility reasons, and tools such as `curl` report their own name unless told otherwise. Because the client chooses the value, it can be changed to anything, which makes it useful for fingerprinting but worthless as proof of identity.

Open `The Request` tab in `View Site` and read the `User-Agent` line.

**Task 3 Q2:** What User-Agent header did the browser provide? `Mozilla/5.0`

## **2.5 The Response**

The server answers with a status line (protocol version, status code, reason phrase), its own headers, and the body, which for a web page is the HTML the browser renders:

```http
HTTP/1.1 200 OK
Content-Type: text/html

<!DOCTYPE html>
<html>
...
```

The room covers `200` (OK) and `404` (Not Found) and points out that status codes reveal outcomes such as whether a login succeeded, which makes them useful for monitoring attacks. The full set is grouped by first digit:

| Range | Class | Common examples |
|---|---|---|
| `1xx` | Informational | `101 Switching Protocols` |
| `2xx` | Success | `200 OK` |
| `3xx` | Redirection | `301 Moved Permanently`, `302 Found` |
| `4xx` | Client error | `403 Forbidden`, `404 Not Found` |
| `5xx` | Server error | `500 Internal Server Error`, `503 Service Unavailable` |

The saved copy answered `200`: the request succeeded and the server returned the page.

**Task 3 Q3:** And what status code did the web server return? `200`

## **2.6 Replicating the Exchange from a Terminal**

This section goes beyond the room, which has no live host (the attackers took the site down). `The Request` tab shows one exchange. Against a live host the same view comes from `curl` with verbose output, which prints the request headers prefixed with `>` and the response headers prefixed with `<`:

```bash
curl -v https://tbfc-holiday-2026.thm/confirm
curl -v -A "Mozilla/5.0" https://tbfc-holiday-2026.thm/confirm
```

The second command sets the User-Agent explicitly with `-A`, the same value the browser sent in the room. Lab hosts often present self signed certificates; add `-k` to skip certificate verification in that case. The browser's developer tools (`F12`, then the Network tab) show the identical request and response data for every resource a page loads.

# **3. Findings**

| Indicator | Value | Source |
|---|---|---|
| Lure URL | `https://tbfc-holiday-2026.thm/confirm` | Day 06 phishing email |
| Phishing domain | `tbfc-holiday-2026.thm` | URL |
| Hosting IP | `10.10.87.42` | DNS resolution |
| Page title | `TBFC Holiday Gift Portal` | Recipient view |
| Data harvested | Roles, tools in use, installed security software, system password | Recipient view, form |
| Exfiltration method | HTTP `POST` on form submit | Room narrative |
| Page background | `#fdf6e3` | Page source, CSS |
| Client User-Agent | `Mozilla/5.0` | `The Request` tab |
| Server response | `200 OK` | `The Request` tab |
| Attributed operators | GET Bandits (Echo, Techno) | Room narrative |

# **Epilogue**

The page that emptied Wareville is built from the same three languages as every other page on the web. HTML gave it a form, CSS gave it a friendly off-white face, and JavaScript made it feel real. Behind it, DNS pointed the town at `10.10.87.42`, the server answered every `GET` with a cheerful `200`, and every `POST` carried another employee's role, tools, security software and password to the attackers.

The GET Bandits built it, and McSkidy now knows their address on the network. They want confidential information about Wareville and TBFC. What Echo and Techno plan to do with it is the next question.
