/**
 * Usability audits of prototypes.
 *
 *   GET  /api/audits             → latest audit per prototype, summary only (dashboard badges)
 *   GET  /api/audits?slug=<slug> → latest full report of one prototype
 *   POST /api/audits             → { slug, esq, sourceHash, report } from scripts/proto-audit.js
 *
 * Team only (middleware.js + the check below).
 * Table: supabase/migrations/20261222_prototype_audits.sql
 */

const { signedInAs } = require('./_auth');

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,99}$/;
const MAX_REPORT_CHARS = 200000;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!process.env.SITE_PASSWORD || !base || !key) {
    return res.status(503).json({ error: 'Audits are not set up on this deployment' });
  }
  const signedIn = signedInAs(req);
  if (!signedIn) return res.status(401).json({ error: 'Sign in required' });

  const db = async (query, init = {}) => {
    const r = await fetch(`${base}/rest/v1/prototype_audits${query}`, {
      ...init,
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  };

  try {
    if (req.method === 'GET' && req.query.slug !== undefined) {
      const slug = String(req.query.slug);
      if (!SLUG_RE.test(slug)) return res.status(400).json({ error: 'slug is not valid' });
      const rows = await db(`?slug=eq.${slug}&select=*&order=created_at.desc&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'No audit yet' });
      return res.status(200).json({ audit: rows[0] });
    }

    if (req.method === 'GET') {
      const rows = await db('?select=slug,esq,source_hash,created_at,issues:report->issues&order=created_at.desc&limit=1000');
      const latest = {};
      for (const row of rows) latest[row.slug] ??= row;
      return res.status(200).json({ audits: Object.values(latest) });
    }

    if (req.method === 'POST') {
      let body = req.body;
      try { if (typeof body === 'string') body = JSON.parse(body); } catch { body = null; }
      const { slug, esq, sourceHash, report } = body || {};
      if (!SLUG_RE.test(String(slug || ''))) return res.status(400).json({ error: 'slug is not valid' });
      if (!Number.isInteger(esq) || esq < 0 || esq > 100) return res.status(400).json({ error: 'esq must be 0–100' });
      if (!/^[0-9a-f]{12}$/.test(String(sourceHash || ''))) return res.status(400).json({ error: 'sourceHash is not valid' });
      if (!report || typeof report !== 'object' || JSON.stringify(report).length > MAX_REPORT_CHARS) {
        return res.status(400).json({ error: 'report is missing or too large' });
      }
      const [row] = await db('', {
        method: 'POST',
        body: JSON.stringify({ slug, esq, source_hash: sourceHash, report, created_by: signedIn }),
      });
      return res.status(201).json({ id: row.id });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('audits:', err);
    return res.status(502).json({ error: 'Database call failed' });
  }
};
