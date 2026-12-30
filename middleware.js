/**
 * Vercel Routing Middleware — access control for the whole prototypes site.
 *
 * Two ways in:
 *  1. Team: a sign-in screen asks for a work email and sends a code (Supabase Auth
 *     OTP). A correct code gives a 30-day signed session cookie. Only addresses on
 *     ALLOWED_EMAIL_DOMAINS (default idealscorp.com) or in ALLOWED_EMAILS get in.
 *     Fallback, not linked anywhere in the UI: /auth/password — HTTP Basic Auth with
 *     SITE_PASSWORD (any username).
 *  2. Test participants: a share link /s/<token> created on the dashboard
 *     (api/share-links.js, table share_links). Opening it sets a signed cookie that
 *     lets the visitor load ONE prototype route (and the static files it needs) until
 *     the link expires or someone deactivates it on the dashboard. Every other page
 *     asks for the team password.
 *
 * Env (Production): SITE_PASSWORD, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY,
 * optional ALLOWED_EMAIL_DOMAINS / ALLOWED_EMAILS (comma-separated).
 * Supabase → Auth → Email Templates must show {{ .Token }} (the code), not only the link.
 * Without SITE_PASSWORD the site stays open, as before.
 *
 * Note: the Angular app is one bundle, so a determined visitor could still read the
 * other prototypes' code from the JS files. This keeps testers on their page; it is
 * not a vault.
 */

export const config = {
  // Everything except Vercel internals
  matcher: '/((?!_vercel).*)',
};

const SHARE_COOKIE = 'proto_share';   // HttpOnly, signed: token|scope|exp|sig
const SCOPE_COOKIE = 'proto_scope';   // readable by Angular: keeps in-app navigation on the shared route
const REALM = 'FVDR Prototypes';

export default async function middleware(request) {
  const url = new URL(request.url);
  const path = url.pathname;
  const password = process.env.SITE_PASSWORD;

  // Share link entry: /s/<token>
  const entry = path.match(/^\/s\/([A-Za-z0-9_-]{16,64})\/?$/);
  if (entry) return openShareLink(entry[1], url);

  if (!password) return; // protection not configured → open site

  // Email-code sign-in endpoints (open to everyone, they are the way in)
  if (path === '/auth/send' && request.method === 'POST') return sendCode(request);
  if (path === '/auth/verify' && request.method === 'POST') return verifyCode(request, url);
  if (path === '/auth/logout') return logout(url);
  if (path === '/auth/password') return passwordSignIn(request, url, password);

  // A cloud audit publishing its report: api/audits.js checks the token itself
  if (path === '/api/audits' && request.method === 'POST' && request.headers.get('x-audit-token')) return;

  const session = await readSession(request);

  // Who is signed in — for the dashboard header
  if (path === '/auth/me') {
    if (session) return json({ email: session.email === 'team-password' ? null : session.email, method: session.email === 'team-password' ? 'password' : 'email' });
    if (hasTeamPassword(request, password)) return json({ email: null, method: 'password' });
    return json({ error: 'Sign in required' }, 401);
  }

  if (session || hasTeamPassword(request, password)) {
    // A teammate who tried a test link themselves: drop its cookies when they leave
    // the shared page, so the app stops keeping them on it
    const scope = getCookie(request, SCOPE_COOKIE);
    if (scope && !isAsset(path) && !path.startsWith('/api/') && !inScope(path, decodeURIComponent(scope))) {
      const headers = new Headers({ Location: url.toString(), 'Cache-Control': 'no-store' });
      clearShareCookies(headers);
      return new Response(null, { status: 302, headers });
    }
    return;
  }

  const share = await readShareCookie(request);
  if (share) {
    // The dashboard's own APIs (share links, audit reports) are for the team only
    if (path.startsWith('/api/share-links') || path.startsWith('/api/audits')) return challenge();
    // Static files (hashed chunks, images, fonts) and the prototypes' own API calls
    if (isAsset(path) || path.startsWith('/api/')) return;

    if (inScope(path, share.scope)) {
      // Page load: re-check the link, so a deactivated one stops working at once
      const link = await findLink(share.token);
      if (!isLive(link)) return expiredPage(true);
      return;
    }
    return Response.redirect(new URL(share.scope, url), 302);
  }

  // Not signed in: pages get the sign-in screen, everything else a bare 401
  if (isAsset(path) || path.startsWith('/api/')) {
    return new Response('Sign in required', { status: 401, headers: { 'Cache-Control': 'no-store' } });
  }
  return loginPage();
}

// ── Email-code sign-in (Supabase Auth OTP) ──────────────────────────────────
// The code is sent and checked by Supabase; on success we issue our own signed
// session cookie, so the middleware never has to refresh Supabase tokens.

const SESSION_COOKIE = 'proto_session';           // HttpOnly, signed: email|exp|sig
const SESSION_DAYS = 30;

function allowedEmail(email) {
  const e = String(email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return false;
  const list = (v) => String(v || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const domains = list(process.env.ALLOWED_EMAIL_DOMAINS || 'idealscorp.com');
  const emails = list(process.env.ALLOWED_EMAILS);
  return emails.includes(e) || domains.includes(e.split('@')[1]);
}

async function readJson(request) {
  try { return await request.json(); } catch { return {}; }
}

function json(body, status = 200, headers = new Headers()) {
  headers.set('Content-Type', 'application/json');
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(body), { status, headers });
}

function supabaseAuth(endpoint, body) {
  const key = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  return fetch(`${process.env.SUPABASE_URL}/auth/v1/${endpoint}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function sendCode(request) {
  const { email } = await readJson(request);
  const e = String(email || '').trim().toLowerCase();
  if (!allowedEmail(e)) return json({ error: 'Use your work email.' }, 403);
  const res = await supabaseAuth('otp', { email: e, create_user: true });
  if (res.status === 429) return json({ error: 'Too many codes requested. Wait a minute and try again.' }, 429);
  if (!res.ok) return json({ error: 'Could not send the code. Try again in a minute.' }, 502);
  return json({ ok: true });
}

async function verifyCode(request, url) {
  const { email, code } = await readJson(request);
  const e = String(email || '').trim().toLowerCase();
  const token = String(code || '').replace(/\s+/g, '');
  if (!allowedEmail(e)) return json({ error: 'Use your work email.' }, 403);
  if (!/^\d{6,10}$/.test(token)) return json({ error: 'Enter the code from the email.' }, 400);

  const res = await supabaseAuth('verify', { type: 'email', email: e, token });
  if (!res.ok) return json({ error: 'The code is wrong or has expired.' }, 401);
  const data = await res.json().catch(() => ({}));
  const verified = String(data?.user?.email || e).toLowerCase();
  if (!allowedEmail(verified)) return json({ error: 'Use your work email.' }, 403);

  const headers = new Headers();
  await setSession(headers, verified);
  return json({ ok: true }, 200, headers);
}

async function passwordSignIn(request, url, password) {
  if (!hasTeamPassword(request, password)) return challenge();
  const next = safeNext(url.searchParams.get('next'));
  const headers = new Headers({ Location: new URL(next, url).toString(), 'Cache-Control': 'no-store' });
  await setSession(headers, 'team-password');
  return new Response(null, { status: 302, headers });
}

function logout(url) {
  const headers = new Headers({ Location: new URL('/', url).toString(), 'Cache-Control': 'no-store' });
  headers.append('Set-Cookie', `${SESSION_COOKIE}=; Path=/; Max-Age=0; Secure; SameSite=Lax; HttpOnly`);
  return new Response(null, { status: 302, headers });
}

async function setSession(headers, email) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400;
  const payload = `${encodeURIComponent(email)}|${exp}`;
  const value = `${payload}|${await hmac(`session:${payload}`)}`;
  headers.append('Set-Cookie', `${SESSION_COOKIE}=${value}; Path=/; Max-Age=${SESSION_DAYS * 86400}; Secure; SameSite=Lax; HttpOnly`);
}

async function readSession(request) {
  const raw = getCookie(request, SESSION_COOKIE);
  if (!raw) return null;
  const parts = raw.split('|');
  if (parts.length !== 3) return null;
  const [emailEnc, expStr, sig] = parts;
  const payload = `${emailEnc}|${expStr}`;
  if (!safeEqual(sig, await hmac(`session:${payload}`))) return null;
  if (Number(expStr) * 1000 <= Date.now()) return null;
  return { email: decodeURIComponent(emailEnc) };
}

function safeNext(next) {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

function loginPage() {
  return new Response(LOGIN_HTML, {
    status: 401,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

const LOGIN_HTML = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sign in · FVDR Prototypes</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:Inter,system-ui,sans-serif;color:#1F2129;background:#fff;font-size:14px;line-height:20px}
  main{width:100%;max-width:360px;padding:24px}
  h1{font-size:24px;line-height:32px;font-weight:600;margin:0 0 8px}
  p{color:#5F616A;margin:0 0 24px}
  label{display:block;font-size:12px;line-height:16px;font-weight:600;margin:0 0 8px}
  input{width:100%;height:40px;padding:0 12px;border:1px solid #DEE0EB;border-radius:4px;font:inherit;color:inherit;outline:none}
  input:focus{border-color:#2C9C74}
  input.code{letter-spacing:4px;font-size:18px}
  button{height:40px;padding:0 16px;border-radius:4px;font:inherit;font-weight:600;cursor:pointer}
  .primary{width:100%;margin-top:16px;border:0;background:#2C9C74;color:#fff}
  .primary:hover{background:#1C8269}.primary:disabled{background:#BBBDC8;cursor:default}
  .link{border:0;background:none;color:#1C8269;padding:0;height:auto;font-weight:400}
  .row{display:flex;justify-content:space-between;margin-top:16px}
  .error{color:#E54430;margin:8px 0 0;min-height:20px}
  [hidden]{display:none!important}
</style></head>
<body><main>
  <form id="step-email">
    <h1>Sign in</h1>
    <p>Enter your work email. We will send you a sign-in code.</p>
    <label for="email">Work email</label>
    <input id="email" type="email" autocomplete="email" required autofocus>
    <div class="error" id="err-email" role="alert"></div>
    <button class="primary" type="submit">Send code</button>
  </form>
  <form id="step-code" hidden>
    <h1>Check your email</h1>
    <p>We sent a code to <strong id="sent-to"></strong>. It works for a few minutes.</p>
    <label for="code">Code</label>
    <input id="code" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required>
    <div class="error" id="err-code" role="alert"></div>
    <button class="primary" type="submit">Sign in</button>
    <div class="row">
      <button class="link" type="button" id="change">Use another email</button>
      <button class="link" type="button" id="resend">Send a new code</button>
    </div>
  </form>
</main>
<script>
  const $ = (id) => document.getElementById(id);
  const next = location.pathname + location.search;
  let email = '';
  async function post(path, body) {
    const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  }
  async function send(errEl, btn) {
    errEl.textContent = ''; btn.disabled = true;
    try { await post('/auth/send', { email }); return true; }
    catch (e) { errEl.textContent = e.message; return false; }
    finally { btn.disabled = false; }
  }
  $('step-email').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    email = $('email').value.trim();
    if (await send($('err-email'), ev.submitter)) {
      $('sent-to').textContent = email;
      $('step-email').hidden = true; $('step-code').hidden = false; $('code').focus();
    }
  });
  $('step-code').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btn = ev.submitter; $('err-code').textContent = ''; btn.disabled = true;
    try { await post('/auth/verify', { email, code: $('code').value }); location.replace(next); }
    catch (e) { $('err-code').textContent = e.message; btn.disabled = false; }
  });
  $('resend').addEventListener('click', async (ev) => {
    if (await send($('err-code'), ev.currentTarget)) $('err-code').textContent = 'New code sent.';
  });
  $('change').addEventListener('click', () => {
    $('step-code').hidden = true; $('step-email').hidden = false; $('code').value = ''; $('email').focus();
  });
</script>
</body></html>`;

// ── Team password ───────────────────────────────────────────────────────────

function hasTeamPassword(request, password) {
  const header = request.headers.get('authorization') || '';
  const [scheme, encoded] = header.split(' ');
  if (scheme !== 'Basic' || !encoded) return false;
  let decoded = '';
  try { decoded = atob(encoded); } catch { return false; }
  const given = decoded.slice(decoded.indexOf(':') + 1);
  return safeEqual(given, password);
}

function challenge() {
  return new Response('Password required', {
    status: 401,
    headers: {
      'WWW-Authenticate': `Basic realm="${REALM}", charset="UTF-8"`,
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

// ── Share links ─────────────────────────────────────────────────────────────

async function openShareLink(token, url) {
  const link = await findLink(token);
  if (!isLive(link)) return expiredPage(false);

  const scope = link.path;
  const exp = Math.floor(new Date(link.expires_at).getTime() / 1000);
  const value = await signCookie(token, scope, exp);
  const maxAge = Math.max(0, exp - Math.floor(Date.now() / 1000));
  const attrs = `Path=/; Max-Age=${maxAge}; Secure; SameSite=Lax`;

  const headers = new Headers({ Location: new URL(scope, url).toString(), 'Cache-Control': 'no-store' });
  headers.append('Set-Cookie', `${SHARE_COOKIE}=${value}; ${attrs}; HttpOnly`);
  headers.append('Set-Cookie', `${SCOPE_COOKIE}=${encodeURIComponent(scope)}; ${attrs}`);
  return new Response(null, { status: 302, headers });
}

async function findLink(token) {
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return null;
  const res = await fetch(
    `${base}/rest/v1/share_links?token=eq.${encodeURIComponent(token)}&select=path,expires_at,revoked_at&limit=1`,
    { headers: { apikey: key, Authorization: `Bearer ${key}` } },
  );
  if (!res.ok) return null;
  const rows = await res.json();
  return rows[0] || null;
}

function isLive(link) {
  return !!link && !link.revoked_at && new Date(link.expires_at).getTime() > Date.now();
}

function expiredPage(clearCookies) {
  const headers = new Headers({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  if (clearCookies) clearShareCookies(headers);
  return new Response(EXPIRED_HTML, { status: 410, headers });
}

function clearShareCookies(headers) {
  headers.append('Set-Cookie', `${SHARE_COOKIE}=; Path=/; Max-Age=0; Secure; SameSite=Lax; HttpOnly`);
  headers.append('Set-Cookie', `${SCOPE_COOKIE}=; Path=/; Max-Age=0; Secure; SameSite=Lax`);
}

const EXPIRED_HTML = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Link expired</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:Inter,system-ui,sans-serif;color:#1F2129;background:#fff}
  main{max-width:400px;padding:24px;text-align:center}
  h1{font-size:20px;line-height:28px;margin:0 0 8px}
  p{font-size:14px;line-height:20px;color:#5F616A;margin:0}
</style></head>
<body><main><h1>This link is no longer active</h1>
<p>It has expired or was turned off. Ask the person who sent it for a new one.</p></main></body></html>`;

// ── Signed cookie ───────────────────────────────────────────────────────────

async function signCookie(token, scope, exp) {
  const payload = `${token}|${encodeURIComponent(scope)}|${exp}`;
  return `${payload}|${await hmac(payload)}`;
}

async function readShareCookie(request) {
  const raw = getCookie(request, SHARE_COOKIE);
  if (!raw) return null;
  const parts = raw.split('|');
  if (parts.length !== 4) return null;
  const [token, scopeEnc, expStr, sig] = parts;
  const payload = `${token}|${scopeEnc}|${expStr}`;
  if (!safeEqual(sig, await hmac(payload))) return null;
  if (Number(expStr) * 1000 <= Date.now()) return null;
  return { token, scope: decodeURIComponent(scopeEnc) };
}

async function hmac(data) {
  const secret = `share-cookie:${process.env.SUPABASE_SERVICE_ROLE_KEY || ''}:${process.env.SITE_PASSWORD || ''}`;
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function getCookie(request, name) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > -1 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function inScope(path, scope) {
  const p = path.replace(/\/+$/, '') || '/';
  return p === scope || p.startsWith(scope + '/');
}

function isAsset(path) {
  return path.startsWith('/assets/') || /\.[a-z0-9]{1,8}$/i.test(path);
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
