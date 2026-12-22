/**
 * Usability audits of prototypes.
 *
 *   GET  /api/audits             → latest audit per prototype (summary), running audits, canRun
 *   GET  /api/audits?slug=<slug> → latest full report of one prototype
 *   POST /api/audits             → { action: 'run', slug } start an audit in the cloud
 *                                  { slug, esq, sourceHash, report } publish (scripts/proto-audit.js)
 *                                  { action: 'fail', slug, error } a cloud run gave up
 *
 * Team only (middleware.js + the check below). A cloud run has no session: it sends the
 * X-Audit-Token it was started with, which only lets it publish or fail its own prototype, once.
 * Tables: supabase/migrations/20261222_prototype_audits.sql, 20261223_prototype_audit_runs.sql
 */

const { signedInAs } = require('./_auth');
const { db, canRun, slugFromToken, listRuns, startRun, failRun, getRun, finishRun } = require('./_audit-run');

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,99}$/;
const MAX_REPORT_CHARS = 200000;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (!process.env.SITE_PASSWORD || !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(503).json({ error: 'Audits are not set up on this deployment' });
  }
  const signedIn = signedInAs(req);
  const tokenSlug = signedIn || req.method !== 'POST' ? null : slugFromToken(req.headers['x-audit-token']);
  if (!signedIn && !tokenSlug) return res.status(401).json({ error: 'Sign in required' });

  try {
    if (req.method === 'GET' && req.query.slug !== undefined) {
      const slug = String(req.query.slug);
      if (!SLUG_RE.test(slug)) return res.status(400).json({ error: 'slug is not valid' });
      const rows = await db(`prototype_audits?slug=eq.${slug}&select=*&order=created_at.desc&limit=1`);
      if (!rows.length) return res.status(404).json({ error: 'No audit yet' });
      return res.status(200).json({ audit: rows[0] });
    }

    if (req.method === 'GET') {
      const [rows, runs] = await Promise.all([
        db('prototype_audits?select=slug,esq,source_hash,created_at,issues:report->issues&order=created_at.desc&limit=1000'),
        // Not set up yet (no table): scores still show, just without the run buttons
        canRun() ? listRuns().catch((err) => { console.error('audit runs:', err); return null; }) : null,
      ]);
      const latest = {};
      for (const row of rows) latest[row.slug] ??= row;
      return res.status(200).json({ audits: Object.values(latest), runs: runs || [], canRun: !!runs });
    }

    if (req.method === 'POST') {
      let body = req.body;
      try { if (typeof body === 'string') body = JSON.parse(body); } catch { body = null; }
      const { action, slug, esq, sourceHash, report } = body || {};
      if (!SLUG_RE.test(String(slug || ''))) return res.status(400).json({ error: 'slug is not valid' });

      if (action === 'run') {
        if (!signedIn) return res.status(403).json({ error: 'Not allowed with this token' });
        if (!canRun()) return res.status(503).json({ error: 'Cloud audits are not set up' });
        const started = await startRun({ slug, reason: 'manual', by: signedIn });
        return res.status(started ? 202 : 200).json({ started });
      }

      let publishedBy = signedIn;
      if (tokenSlug) {
        const run = tokenSlug === slug ? await getRun(slug) : null;
        if (!run) return res.status(403).json({ error: 'This run is over or is for another prototype' });
        publishedBy = run.requested_by;
      }

      if (action === 'fail') {
        await failRun(slug, body.error || 'The audit could not be finished');
        return res.status(200).json({ ok: true });
      }
      if (action !== undefined) return res.status(400).json({ error: 'Unknown action' });

      if (!Number.isInteger(esq) || esq < 0 || esq > 100) return res.status(400).json({ error: 'esq must be 0–100' });
      if (!/^[0-9a-f]{12}$/.test(String(sourceHash || ''))) return res.status(400).json({ error: 'sourceHash is not valid' });
      if (!report || typeof report !== 'object' || JSON.stringify(report).length > MAX_REPORT_CHARS) {
        return res.status(400).json({ error: 'report is missing or too large' });
      }
      const [row] = await db('prototype_audits', {
        method: 'POST',
        body: JSON.stringify({ slug, esq, source_hash: sourceHash, report, created_by: publishedBy }),
      });
      if (tokenSlug) await finishRun(slug);
      return res.status(201).json({ id: row.id });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('audits:', err);
    return res.status(502).json({ error: 'Could not complete the request' });
  }
};
