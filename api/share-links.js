/**
 * Test links for prototypes — used by the dashboard's "Share for testing" modal.
 *
 *   GET    /api/share-links?path=/slug   → active links for that prototype
 *   POST   /api/share-links              → { path, title?, days } → new link
 *   DELETE /api/share-links?id=<uuid>    → deactivate a link
 *
 * middleware.js already guards this endpoint; it checks the team session cookie
 * (email sign-in) or the Basic Auth password again here so it can never be reached
 * without them. The signer's email is stored as created_by.
 * The service-role key stays on the server, designers never touch Supabase.
 *
 * Env: SITE_PASSWORD, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
 * Table: supabase/migrations/20261221_share_links.sql
 */

const crypto = require('crypto');

const ALLOWED_DAYS = [1, 3, 7, 14, 30];
const PATH_RE = /^\/[a-z0-9][a-z0-9\-/]*$/;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  const password = process.env.SITE_PASSWORD;
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!password || !base || !key) {
    res.status(503).json({ error: 'Test links are not set up on this deployment' });
    return;
  }
  const signedIn = readSession(req) || (hasTeamPassword(req, password) ? 'team-password' : null);
  if (!signedIn) {
    res.status(401).json({ error: 'Sign in required' });
    return;
  }

  const db = (query, init = {}) =>
    fetch(`${base}/rest/v1/share_links${query}`, {
      ...init,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
        ...(init.headers || {}),
      },
    });

  try {
    if (req.method === 'GET') {
      const path = String(req.query.path || '');
      if (!PATH_RE.test(path)) return res.status(400).json({ error: 'path is required' });
      const now = new Date().toISOString();
      const r = await db(
        `?path=eq.${encodeURIComponent(path)}&revoked_at=is.null&expires_at=gt.${encodeURIComponent(now)}` +
          '&select=*&order=created_at.desc',
      );
      if (!r.ok) throw new Error(await r.text());
      const rows = await r.json();
      return res.status(200).json({ links: rows.map((row) => withUrl(row, req)) });
    }

    if (req.method === 'POST') {
      let body = req.body;
      try { if (typeof body === 'string') body = JSON.parse(body); } catch { body = null; }
      const path = String(body?.path || '');
      const days = Number(body?.days);
      if (!PATH_RE.test(path)) return res.status(400).json({ error: 'path must look like /prototype-slug' });
      if (!ALLOWED_DAYS.includes(days)) return res.status(400).json({ error: `days must be one of ${ALLOWED_DAYS.join(', ')}` });

      const row = {
        token: crypto.randomBytes(18).toString('base64url'),
        path,
        title: String(body?.title || '').slice(0, 200),
        expires_at: new Date(Date.now() + days * 86400000).toISOString(),
      };
      let r = await db('', { method: 'POST', body: JSON.stringify({ ...row, created_by: signedIn }) });
      // Table from before created_by existed: store the link anyway
      if (!r.ok && r.status === 400) r = await db('', { method: 'POST', body: JSON.stringify(row) });
      if (!r.ok) throw new Error(await r.text());
      const [created] = await r.json();
      return res.status(201).json({ link: withUrl(created, req) });
    }

    if (req.method === 'DELETE') {
      const id = String(req.query.id || '');
      if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: 'id is required' });
      const r = await db(`?id=eq.${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ revoked_at: new Date().toISOString() }),
      });
      if (!r.ok) throw new Error(await r.text());
      return res.status(200).json({ ok: true });
    }

    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(502).json({ error: `Database call failed: ${String(err.message || err).slice(0, 300)}` });
  }
};

function withUrl(row, req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return { ...row, url: `https://${host}/s/${row.token}` };
}

/** Email of the team session set by middleware.js (same signature scheme), or null */
function readSession(req) {
  const match = String(req.headers.cookie || '').match(/(?:^|;\s*)proto_session=([^;]+)/);
  if (!match) return null;
  const parts = match[1].split('|');
  if (parts.length !== 3) return null;
  const [emailEnc, expStr, sig] = parts;
  const payload = `${emailEnc}|${expStr}`;
  const secret = `share-cookie:${process.env.SUPABASE_SERVICE_ROLE_KEY || ''}:${process.env.SITE_PASSWORD || ''}`;
  const expected = crypto.createHmac('sha256', secret).update(`session:${payload}`).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  if (Number(expStr) * 1000 <= Date.now()) return null;
  return decodeURIComponent(emailEnc);
}

function hasTeamPassword(req, password) {
  const header = req.headers.authorization || '';
  const [scheme, encoded] = header.split(' ');
  if (scheme !== 'Basic' || !encoded) return false;
  const decoded = Buffer.from(encoded, 'base64').toString('utf8');
  const given = Buffer.from(decoded.slice(decoded.indexOf(':') + 1));
  const expected = Buffer.from(password);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}
