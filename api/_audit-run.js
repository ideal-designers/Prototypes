/**
 * Starts a usability audit in the cloud: a Claude scheduled task with an API trigger.
 * Used by api/audits.js (button on the dashboard) and scripts/proto-audit.js refresh
 * (new version of an audited prototype, on production builds).
 *
 * Each run gets a publish token for its own prototype only, valid for RUN_MINUTES,
 * so the cloud needs no stored secret and can't touch anything else.
 *
 * Env: AUDIT_ROUTINE_ID (trig_…), AUDIT_ROUTINE_TOKEN, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
 * Table: supabase/migrations/20261223_prototype_audit_runs.sql
 */

const crypto = require('crypto');

/** A run with no report after this long counts as failed and can be started again */
const RUN_MINUTES = 90;
const cutoff = () => new Date(Date.now() - RUN_MINUTES * 60000).toISOString();

const canRun = () => !!(process.env.AUDIT_ROUTINE_ID && process.env.AUDIT_ROUTINE_TOKEN);

async function db(pathAndQuery, { prefer, ...init } = {}) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${pathAndQuery}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: ['return=representation', prefer].filter(Boolean).join(','),
    },
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

// ── Publish token: slug|exp|sig ─────────────────────────────────────────────

const sign = (slug, exp) =>
  crypto.createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY || '').update(`audit-publish:${slug}|${exp}`).digest('base64url');

function publishToken(slug) {
  const exp = Math.floor(Date.now() / 1000) + RUN_MINUTES * 60;
  return `${slug}|${exp}|${sign(slug, exp)}`;
}

/** Prototype the token is for, or null */
function slugFromToken(token) {
  const [slug, exp, sig, extra] = String(token || '').split('|');
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !slug || !exp || !sig || extra !== undefined) return null;
  const expected = sign(slug, exp);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  return Number(exp) * 1000 > Date.now() ? slug : null;
}

// ── Runs ────────────────────────────────────────────────────────────────────

/** Running and failed runs; one that never reported back is shown as failed */
async function listRuns() {
  const rows = await db('prototype_audit_runs?select=slug,status,reason,started_at,error');
  return rows.map(r =>
    r.status === 'running' && new Date(r.started_at) < new Date(cutoff())
      ? { ...r, status: 'failed', error: 'The audit did not finish in time' } : r);
}

/** Starts a run. False when one is already going for this prototype. */
async function startRun({ slug, reason, by = null }) {
  // Clear a failed or stuck run, then claim the slug: the primary key lets only one through
  await db(`prototype_audit_runs?slug=eq.${slug}&or=(status.eq.failed,started_at.lt.${encodeURIComponent(cutoff())})`, { method: 'DELETE' });
  const claimed = await db('prototype_audit_runs', {
    method: 'POST',
    prefer: 'resolution=ignore-duplicates',
    body: JSON.stringify({ slug, reason, requested_by: by }),
  });
  if (!claimed.length) return false;

  try {
    const r = await fetch(`https://api.anthropic.com/v1/claude_code/routines/${process.env.AUDIT_ROUTINE_ID}/fire`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.AUDIT_ROUTINE_TOKEN}`,
        'anthropic-version': '2026-10-21',
        'anthropic-beta': 'experimental-cc-routine-2026-04-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: `slug: ${slug}\ntoken: ${publishToken(slug)}` }),
    });
    if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300)}`);
    return true;
  } catch (err) {
    console.error('audit run:', err);
    await failRun(slug, 'Claude could not be started').catch(() => {});
    throw err;
  }
}

const failRun = (slug, error) =>
  db(`prototype_audit_runs?slug=eq.${slug}&status=eq.running`, { method: 'PATCH', body: JSON.stringify({ status: 'failed', error: String(error).slice(0, 300) }) });

const getRun = async (slug) => (await db(`prototype_audit_runs?slug=eq.${slug}&select=*`))[0] || null;
const finishRun = (slug) => db(`prototype_audit_runs?slug=eq.${slug}`, { method: 'DELETE' });

module.exports = { db, canRun, slugFromToken, listRuns, startRun, failRun, getRun, finishRun };
