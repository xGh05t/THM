'use strict';

const express = require('express');
const session = require('express-session');
const ejs = require('ejs');
const Datastore = require('@seald-io/nedb');
const crypto = require('crypto');

const PORT = process.env.PORT ? Number(process.env.PORT) : 80;

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: 'byte-lotus-poolside',
  resave: false,
  saveUninitialized: false,
}));

const db = new Datastore();

async function seed() {
  await db.removeAsync({}, { multi: true });
  await db.insertAsync([
    { username: 'guest', password: 'sunshine', role: 'guest' },
    { username: 'attendant', password: crypto.randomBytes(18).toString('hex'), role: 'staff' },
  ]);
}

// ---------- views (inline, themed) ----------
function page(body) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Byte Lotus &mdash; Poolside</title>
<style>
  :root{--sand:#f3ead7;--ink:#1c2b2d;--teal:#0f6f6a;--coral:#e0795b;}
  *{box-sizing:border-box}
  body{margin:0;font:16px/1.5 -apple-system,Segoe UI,Roboto,sans-serif;color:var(--ink);
       background:linear-gradient(160deg,#fdfaf3,#f3ead7 60%,#e7dcc4);min-height:100vh}
  .wrap{max-width:560px;margin:0 auto;padding:64px 24px}
  .lotus{letter-spacing:.35em;text-transform:uppercase;font-size:12px;color:var(--teal)}
  h1{font-size:40px;margin:.2em 0 .1em}
  .sub{color:#5a6b6c;margin-top:0}
  .card{background:#fffdf8;border:1px solid #e7dcc4;border-radius:14px;padding:24px;margin-top:28px;
        box-shadow:0 10px 30px rgba(28,43,45,.06)}
  label{display:block;font-size:13px;color:#5a6b6c;margin:10px 0 4px}
  input,textarea{width:100%;padding:10px 12px;border:1px solid #d7cbb2;border-radius:9px;background:#fff;font:inherit}
  textarea{min-height:120px;font-family:ui-monospace,Menlo,monospace}
  button{margin-top:16px;background:var(--teal);color:#fff;border:0;border-radius:9px;
         padding:11px 18px;font:inherit;cursor:pointer}
  button:hover{background:#0c5a56}
  .muted{color:#8a8170;font-size:13px}
  pre{background:#10201f;color:#dfeee9;padding:14px;border-radius:9px;overflow:auto}
  a{color:var(--teal)}
</style></head><body><div class="wrap">${body}</div></body></html>`;
}

function landing(err) {
  return page(`
    <div class="lotus">&mdash; poolside &mdash;</div>
    <h1>Byte&nbsp;Lotus</h1>
    <p class="sub">Reserve a cabana. Claim a sunbed. The pool remembers your usual.</p>
    <div class="card">
      <form method="post" action="/login">
        <label>Staff / Guest ID</label>
        <input name="username" autocomplete="off" placeholder="attendant">
        <label>Passphrase</label>
        <input name="password" type="password" autocomplete="off">
        <button type="submit">Sign in</button>
        ${err ? `<p class="muted" style="color:#b5462f">${err}</p>` : ''}
      </form>
    </div>
    <p class="muted" style="margin-top:18px">Byte Lotus never forgets &middot; Stay Noticed&trade;</p>`);
}

function staffDash(user, rendered, lastTpl) {
  return page(`
    <div class="lotus">&mdash; staff console &mdash;</div>
    <h1>Cabana Desk</h1>
    <p class="sub">Signed in as <strong>${user}</strong>. Customise the guest booking-confirmation message below.</p>
    <div class="card">
      <form method="post" action="/staff/preview">
        <label>Confirmation template <span class="muted">(EJS &mdash; use <code>&lt;%= guest %&gt;</code> to personalise)</span></label>
        <textarea name="template">${lastTpl || 'Dear <%= guest %>, your Byte Lotus cabana is confirmed.'}</textarea>
        <button type="submit">Preview</button>
      </form>
      ${rendered !== null && rendered !== undefined ? `<label style="margin-top:18px">Preview</label><pre>${rendered}</pre>` : ''}
    </div>
    <p class="muted" style="margin-top:18px"><a href="/logout">Sign out</a></p>`);
}

// ---------- auth ----------
async function loginHandler(req, res) {
  const username = req.body.username;
  const password = req.body.password;

  let user = null;
  try {
    user = await db.findOneAsync({ username, password });
  } catch (e) {
  }

  if (!user) {
    if ((req.headers['content-type'] || '').includes('application/json')) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    return res.status(401).send(landing('Invalid credentials.'));
  }

  req.session.user = { username: user.username, role: user.role };

  if ((req.headers['content-type'] || '').includes('application/json')) {
    return res.json({ ok: true, role: user.role });
  }
  return res.redirect('/staff');
}

app.post('/login', loginHandler);
app.post('/api/login', loginHandler);

app.get('/logout', (req, res) => { req.session.destroy(() => res.redirect('/')); });

function requireStaff(req, res, next) {
  if (req.session.user && req.session.user.role === 'staff') return next();
  return res.status(403).send(page('<h1>403</h1><p class="sub">Staff access only.</p><p><a href="/">Back</a></p>'));
}

// ---------- pages ----------
app.get('/', (req, res) => res.send(landing(null)));

app.get('/staff', requireStaff, (req, res) => {
  res.send(staffDash(req.session.user.username, null, null));
});

app.post('/staff/preview', requireStaff, (req, res) => {
  const template = req.body.template || '';
  let rendered;
  try {
    rendered = ejs.render(template, { guest: req.session.user.username, hotel: 'Byte Lotus' });
  } catch (e) {
    rendered = 'Template error: ' + e.message;
  }
  res.send(staffDash(req.session.user.username, rendered, template));
});

// ---------- boot ----------
seed()
  .then(() => app.listen(PORT, () => console.log(`poolside portal listening on :${PORT}`)))
  .catch((err) => { console.error('seed failed:', err.message); process.exit(1); });
