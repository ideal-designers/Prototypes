/**
 * Vercel Routing Middleware — access control for the whole prototypes site.
 *
 * Two ways in:
 *  1. Team: HTTP Basic Auth with SITE_PASSWORD (any username). The browser asks once
 *     and then sends it with every request, assets included.
 *  2. Test participants: a share link /s/<token> created on the dashboard
 *     (api/share-links.js, table share_links). Opening it sets a signed cookie that
 *     lets the visitor load ONE prototype route (and the static files it needs) until
 *     the link expires or someone deactivates it on the dashboard. Every other page
 *     asks for the team password.
 *
 * Env (Production): SITE_PASSWORD, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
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

  if (hasTeamPassword(request, password)) {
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
    // The dashboard's share-link API is for the team only
    if (path.startsWith('/api/share-links')) return challenge();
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

  return challenge();
}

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
