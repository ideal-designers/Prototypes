/**
 * Team sign-in check shared by the API functions (the leading _ keeps Vercel from
 * exposing this file as an endpoint). Same cookie and signature as middleware.js.
 */

const crypto = require('crypto');

/** Work email, 'team-password' for a password sign-in, or null */
function signedInAs(req) {
  const password = process.env.SITE_PASSWORD;
  if (!password) return null;
  return readSession(req) || (hasTeamPassword(req, password) ? 'team-password' : null);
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

module.exports = { signedInAs };
